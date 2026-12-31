import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/portfolio';
import { resetKineticSpans, runGaussianWave } from '../lib/choreographer';
import {
  formatDayReadout,
  parseContributionsPayload,
  type ContributionDay,
  type ParsedContributions,
} from '../lib/githubContributions';
import { clamp, hapticTap, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { ExternalArrowIcon } from './Icons';
import { KineticText } from './KineticText';
import './GitHubContributions.css';

type FetchState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'loaded'; readonly data: ParsedContributions };

interface WeeksStyle extends CSSProperties { '--contrib-weeks': number }

const SKELETON_WEEKS = 53;
const SKELETON_CELLS = Array.from({ length: SKELETON_WEEKS * 7 }, (_, i) => i);
const BEAT_INTERVAL_MS = 2600;
const CHART_SHINE_DURATION_MS = 1150;
const TITLE_SHINE_DURATION_MS = 1350;
const REFRESH_STALE_MS = 5 * 60 * 1000;
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

function updateSpot(el: HTMLElement, x: number, y: number, litClass: string): void {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  setVars(el, {
    '--mx': `${(clamp((x - r.left) / r.width, 0, 1) * 100).toFixed(1)}%`,
    '--my': `${(clamp((y - r.top) / r.height, 0, 1) * 100).toFixed(1)}%`,
  });
  el.classList.add(litClass);
}

export function GitHubContributions() {
  const [state, setState] = useState<FetchState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const headingCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const hoveringGridRef = useRef(false);
  const hoveringHeadingRef = useRef(false);
  const visibleRef = useRef(false);
  const waveRafRef = useRef(0);
  const cancelTitleWaveRef = useRef<(() => void) | null>(null);
  const beatTurnRef = useRef<'chart' | 'title'>('chart');
  const lastFetchedRef = useRef(0);
  const userScrolledRef = useRef(false);
  const popTimersRef = useRef<Map<number, number>>(new Map());

  const fetchLatest = useCallback((signal: AbortSignal, background: boolean) => {
    fetch(PROFILE.githubContributionsUrl, {
      signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((json) => {
        if (signal.aborted) return;
        const parsed = parseContributionsPayload(json);
        if (!parsed) {
          if (!background) setState({ status: 'error' });
          return;
        }
        lastFetchedRef.current = Date.now();
        setState({ status: 'loaded', data: parsed });
      })
      .catch((err: unknown) => {
        if (signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!background) setState({ status: 'error' });
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchLatest(controller.signal, false);

    let bgController: AbortController | null = null;
    const triggerBackgroundRefresh = () => {
      if (document.hidden) return;
      bgController?.abort();
      bgController = new AbortController();
      fetchLatest(bgController.signal, true);
    };

    const onVisibility = () => {
      if (!document.hidden && Date.now() - lastFetchedRef.current >= REFRESH_STALE_MS) {
        triggerBackgroundRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const refreshId = window.setInterval(triggerBackgroundRefresh, REFRESH_INTERVAL_MS);

    return () => {
      controller.abort();
      bgController?.abort();
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(refreshId);
    };
  }, [attempt, fetchLatest]);

  const scrollToRecent = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller || userScrolledRef.current) return;
    if (scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollLeft = scroller.scrollWidth;
    }
  }, []);

  useEffect(() => {
    if (state.status !== 'loaded') return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      scrollToRecent();
      raf2 = window.requestAnimationFrame(scrollToRecent);
    });
    const onResize = () => scrollToRecent();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      window.removeEventListener('resize', onResize);
    };
  }, [state.status, scrollToRecent]);

  const clearChartWave = useCallback(() => {
    if (waveRafRef.current) {
      window.cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = 0;
    }
    const grid = gridRef.current;
    if (!grid) return;
    const cells = grid.querySelectorAll<HTMLButtonElement>('.contrib-cell[data-active="true"]');
    cells.forEach((c) => {
      c.style.setProperty('--cell-shine', '0');
      c.removeAttribute('data-shining');
    });
  }, []);

  const stopTitleWave = useCallback((reset: boolean) => {
    cancelTitleWaveRef.current?.();
    cancelTitleWaveRef.current = null;
    if (reset) resetKineticSpans(headingCharsRef.current);
  }, []);

  const handleHeadingCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    headingCharsRef.current = chars;
  }, []);

  const handleHeadingHover = useCallback((hovering: boolean) => {
    hoveringHeadingRef.current = hovering;
    if (hovering) stopTitleWave(false);
  }, [stopTitleWave]);

  const loadedWeeks = state.status === 'loaded' ? state.data.weeks : 0;

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const runChartWave = () => {
      clearChartWave();
      if (hoveringGridRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) return false;
      const grid = gridRef.current;
      if (!grid) return false;
      const activeCells = Array.from(grid.querySelectorAll<HTMLButtonElement>('.contrib-cell[data-active="true"]'));
      if (!activeCells.length) return false;

      const start = performance.now();
      const totalSpan = loadedWeeks + 8;
      const step = (now: number) => {
        if (hoveringGridRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) {
          clearChartWave();
          return;
        }
        const p = (now - start) / CHART_SHINE_DURATION_MS;
        if (p >= 1) {
          clearChartWave();
          return;
        }
        const centerCol = -4 + p * totalSpan;
        for (const cell of activeCells) {
          const col = Number(cell.dataset.col);
          const dist = (col - centerCol) / 3.0;
          const v = Math.exp(-0.5 * dist * dist);
          if (v > 0.04) {
            cell.style.setProperty('--cell-shine', v.toFixed(3));
            cell.setAttribute('data-shining', 'true');
          } else {
            cell.style.setProperty('--cell-shine', '0');
            cell.removeAttribute('data-shining');
          }
        }
        waveRafRef.current = window.requestAnimationFrame(step);
      };
      waveRafRef.current = window.requestAnimationFrame(step);
      return true;
    };

    const runTitleWave = () => {
      if (hoveringHeadingRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) return false;
      const chars = headingCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
      if (!chars.length) return false;
      stopTitleWave(false);
      cancelTitleWaveRef.current = runGaussianWave({
        getSpans: () => chars,
        durationMs: TITLE_SHINE_DURATION_MS,
        sigma: 1.6,
        liftPx: 8,
        scaleBoost: 0.08,
        rotateDeg: 2.5,
        shouldContinue: () => !prefersReducedMotion() && !document.hidden && visibleRef.current && !hoveringHeadingRef.current,
        onDone: (ok) => {
          cancelTitleWaveRef.current = null;
          if (ok) resetKineticSpans(chars);
        },
      });
      return true;
    };

    const runNextBeat = () => {
      if (document.hidden || !visibleRef.current || prefersReducedMotion()) return;
      if (waveRafRef.current || cancelTitleWaveRef.current) return;
      const turn = beatTurnRef.current;
      beatTurnRef.current = turn === 'chart' ? 'title' : 'chart';
      if (turn === 'chart' && state.status === 'loaded') {
        if (!runChartWave()) runTitleWave();
      } else {
        if (!runTitleWave() && state.status === 'loaded') runChartWave();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        visibleRef.current = Boolean(entry?.isIntersecting);
        if (visibleRef.current) {
          scrollToRecent();
        } else {
          clearChartWave();
          stopTitleWave(true);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(sectionEl);

    const onVisibility = () => {
      if (document.hidden) {
        clearChartWave();
        stopTitleWave(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const initialTimer = window.setTimeout(runNextBeat, 700);
    const intervalId = window.setInterval(runNextBeat, BEAT_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      clearChartWave();
      stopTitleWave(true);
    };
  }, [state.status, loadedWeeks, clearChartWave, stopTitleWave, scrollToRecent]);

  useEffect(() => {
    const timers = popTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const handleRetry = () => {
    hapticTap(8);
    setPinnedIdx(null);
    setHoveredDay(null);
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const handleCellClick = (day: ContributionDay, el: HTMLButtonElement) => {
    hapticTap(8);
    setPinnedIdx((prev) => (prev === day.idx ? null : day.idx));
    if (prefersReducedMotion()) return;
    el.style.setProperty('--cell-pop', '1');
    const prevTimer = popTimersRef.current.get(day.idx);
    if (prevTimer) window.clearTimeout(prevTimer);
    const nextTimer = window.setTimeout(() => {
      el.style.setProperty('--cell-pop', '0');
      popTimersRef.current.delete(day.idx);
    }, 220);
    popTimersRef.current.set(day.idx, nextTimer);
  };

  const pinnedDay = state.status === 'loaded' && pinnedIdx !== null ? (state.data.days[pinnedIdx] ?? null) : null;
  const readoutDay = hoveredDay ?? pinnedDay;

  const headingText =
    state.status === 'loaded'
      ? `${state.data.total.toLocaleString()} contributions in the past year`
      : state.status === 'loading'
        ? 'contributions in the past year'
        : 'github contributions';

  return (
    <section
      ref={sectionRef}
      className="bento-folder bento-glass frosted-glass reveal contrib-section"
      aria-labelledby="heading-contributions"
      onPointerEnter={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')}
      onPointerMove={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')}
      onPointerLeave={(e) => e.currentTarget.classList.remove('is-folder-lit')}
    >
      <span className="bento-folder-sheen" aria-hidden="true" />
      <div className="bento-wide-top">
        <h3 className="bento-wide-heading contrib-heading" id="heading-contributions" aria-label={headingText}>
          <KineticText
            key={headingText}
            text={headingText}
            maxHop={12}
            radius={130}
            onCharsReady={handleHeadingCharsReady}
            onHoverChange={handleHeadingHover}
          />
        </h3>
        <a
          className="bento-wide-meta contrib-profile-link"
          href={PROFILE.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Josh Bernard Magsipoc GitHub profile"
        >
          <span>{PROFILE.githubHandle}</span>
          <ExternalArrowIcon size={15} className="contrib-ext-arrow" />
        </a>
      </div>

      <div
        className="cred-folder-well contrib-well"
        onPointerEnter={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')}
        onPointerMove={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')}
        onPointerLeave={(e) => e.currentTarget.classList.remove('is-well-lit')}
      >
        <span className="cred-well-sheen" aria-hidden="true" />

        {state.status === 'error' && (
          <div className="contrib-error" role="alert">
            <p className="contrib-error-msg">Couldn’t load live GitHub contributions right now.</p>
            <button type="button" className="contrib-retry-btn" onClick={handleRetry}>
              retry
            </button>
          </div>
        )}

        {state.status === 'loading' && (
          <>
            <div className="contrib-scroll" aria-busy="true" aria-label="Loading GitHub contributions">
              <div className="contrib-canvas" style={{ '--contrib-weeks': SKELETON_WEEKS } as WeeksStyle}>
                <div className="contrib-months" aria-hidden="true">
                  <span className="contrib-month-lbl">&nbsp;</span>
                </div>
                <div className="contrib-weekdays" aria-hidden="true">
                  <span /><span>mon</span><span /><span>wed</span><span /><span>fri</span><span />
                </div>
                <div className="contrib-grid">
                  {SKELETON_CELLS.map((i) => (
                    <span key={i} className="contrib-cell is-skeleton" aria-hidden="true" />
                  ))}
                </div>
              </div>
            </div>
            <div className="contrib-footer">
              <span className="contrib-readout">loading live contribution graph…</span>
            </div>
          </>
        )}

        {state.status === 'loaded' && (
          <>
            <div
              ref={scrollRef}
              className="contrib-scroll"
              onPointerDown={() => { userScrolledRef.current = true; }}
              onTouchStart={() => { userScrolledRef.current = true; }}
            >
              <div className="contrib-canvas" style={{ '--contrib-weeks': state.data.weeks } as WeeksStyle}>
                <div className="contrib-months" aria-hidden="true">
                  {state.data.monthMarks.map((m) => (
                    <span key={`${m.col}-${m.name}`} className="contrib-month-lbl" style={{ gridColumn: m.col }}>
                      {m.name}
                    </span>
                  ))}
                </div>
                <div className="contrib-weekdays" aria-hidden="true">
                  <span /><span>mon</span><span /><span>wed</span><span /><span>fri</span><span />
                </div>
                <div
                  ref={gridRef}
                  className="contrib-grid"
                  role="group"
                  aria-label="Past year GitHub contribution heatmap"
                  onPointerEnter={() => {
                    hoveringGridRef.current = true;
                    clearChartWave();
                  }}
                  onPointerLeave={() => {
                    hoveringGridRef.current = false;
                    setHoveredDay(null);
                  }}
                  onFocusCapture={() => {
                    hoveringGridRef.current = true;
                    clearChartWave();
                  }}
                  onBlurCapture={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      hoveringGridRef.current = false;
                      setHoveredDay(null);
                    }
                  }}
                >
                  {state.data.days.map((day) => {
                    const pinned = pinnedIdx === day.idx;
                    const label = formatDayReadout(day);
                    return (
                      <button
                        key={day.date}
                        type="button"
                        className={`contrib-cell${pinned ? ' is-pinned' : ''}`}
                        data-col={day.col}
                        data-level={day.level}
                        data-active={day.level > 0 ? 'true' : 'false'}
                        aria-pressed={pinned}
                        aria-label={label}
                        onPointerEnter={() => setHoveredDay(day)}
                        onFocus={() => setHoveredDay(day)}
                        onClick={(e) => handleCellClick(day, e.currentTarget)}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="contrib-footer">
              <span className="contrib-readout" aria-live="polite">
                {readoutDay ? (
                  <>
                    <strong>{readoutDay.count} {readoutDay.count === 1 ? 'contribution' : 'contributions'}</strong> on {readoutDay.label}
                  </>
                ) : (
                  state.data.rangeLabel
                )}
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
