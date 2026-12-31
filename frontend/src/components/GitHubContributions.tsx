import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/portfolio';
import {
  CONTRIB_LEVELS,
  countDaysAtLevel,
  formatDayReadout,
  isDayDimmed,
  parseContributionsPayload,
  type ContributionDay,
  type ContributionLevel,
  type ParsedContributions,
} from '../lib/githubContributions';
import { clamp, hapticTap, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { ExternalArrowIcon } from './Icons';
import './GitHubContributions.css';

type FetchState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'loaded'; readonly data: ParsedContributions };

interface WeeksStyle extends CSSProperties { '--contrib-weeks': number }

const SKELETON_WEEKS = 53;
const SKELETON_CELLS = Array.from({ length: SKELETON_WEEKS * 7 }, (_, i) => i);
const SHINE_INTERVAL_MS = 4800;
const SHINE_DURATION_MS = 1850;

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
  const [levelFilter, setLevelFilter] = useState<ContributionLevel | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const hoveringGridRef = useRef(false);
  const visibleRef = useRef(false);
  const waveRafRef = useRef(0);
  const popTimersRef = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch(PROFILE.githubContributionsUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((json) => {
        if (!active) return;
        const parsed = parseContributionsPayload(json);
        if (!parsed) {
          setState({ status: 'error' });
          return;
        }
        setState({ status: 'loaded', data: parsed });
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setState({ status: 'error' });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  useEffect(() => {
    if (state.status !== 'loaded') return;
    const scroller = scrollRef.current;
    if (!scroller || window.innerWidth > 640) return;
    const raf = window.requestAnimationFrame(() => {
      scroller.scrollLeft = scroller.scrollWidth;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [state]);

  const clearWave = useCallback(() => {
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

  const loadedWeeks = state.status === 'loaded' ? state.data.weeks : 0;

  useEffect(() => {
    if (state.status !== 'loaded' || prefersReducedMotion()) return;
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const runWave = () => {
      clearWave();
      if (hoveringGridRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) return;
      const grid = gridRef.current;
      if (!grid) return;
      const activeCells = Array.from(grid.querySelectorAll<HTMLButtonElement>('.contrib-cell[data-active="true"]'));
      if (!activeCells.length) return;

      const start = performance.now();
      const totalSpan = loadedWeeks + 8;
      const step = (now: number) => {
        if (hoveringGridRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) {
          clearWave();
          return;
        }
        const p = (now - start) / SHINE_DURATION_MS;
        if (p >= 1) {
          clearWave();
          return;
        }
        const centerCol = -4 + p * totalSpan;
        for (const cell of activeCells) {
          const col = Number(cell.dataset.col);
          const dist = (col - centerCol) / 3.2;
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
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        visibleRef.current = Boolean(entry?.isIntersecting);
        if (!visibleRef.current) clearWave();
      },
      { threshold: 0.12 },
    );
    observer.observe(sectionEl);

    const onVisibility = () => {
      if (document.hidden) clearWave();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const initialTimer = window.setTimeout(runWave, 900);
    const intervalId = window.setInterval(runWave, SHINE_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      clearWave();
    };
  }, [state.status, loadedWeeks, clearWave]);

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
    setLevelFilter(null);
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

  const handleLegendClick = (lv: ContributionLevel) => {
    hapticTap(8);
    setLevelFilter((prev) => (prev === lv ? null : lv));
  };

  const pinnedDay = state.status === 'loaded' && pinnedIdx !== null ? (state.data.days[pinnedIdx] ?? null) : null;
  const readoutDay = hoveredDay ?? pinnedDay;

  const renderLegend = (interactive: boolean) => (
    <div className="contrib-legend" role="group" aria-label="Filter by contribution intensity">
      <span>less</span>
      {CONTRIB_LEVELS.map((lv) => {
        const active = interactive && levelFilter === lv;
        return (
          <button
            key={lv}
            type="button"
            className={`contrib-legend-btn${active ? ' is-active' : ''}`}
            disabled={!interactive}
            aria-pressed={active}
            aria-label={`Filter level ${lv} contribution days`}
            onClick={() => handleLegendClick(lv)}
          >
            <span className="contrib-legend-swatch" data-level={lv} aria-hidden="true" />
          </button>
        );
      })}
      <span>more</span>
    </div>
  );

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
        <h3 className="bento-wide-heading" id="heading-contributions">
          {state.status === 'loaded' ? (
            <>
              <span className="contrib-total-num">{state.data.total.toLocaleString()}</span> contributions in the past year
            </>
          ) : state.status === 'loading' ? (
            'contributions in the past year'
          ) : (
            'github contributions'
          )}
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
              {renderLegend(false)}
            </div>
          </>
        )}

        {state.status === 'loaded' && (
          <>
            <div ref={scrollRef} className="contrib-scroll">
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
                    clearWave();
                  }}
                  onPointerLeave={() => {
                    hoveringGridRef.current = false;
                    setHoveredDay(null);
                  }}
                  onFocusCapture={() => {
                    hoveringGridRef.current = true;
                    clearWave();
                  }}
                  onBlurCapture={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      hoveringGridRef.current = false;
                      setHoveredDay(null);
                    }
                  }}
                >
                  {state.data.days.map((day) => {
                    const dimmed = isDayDimmed(day, levelFilter);
                    const pinned = pinnedIdx === day.idx;
                    const label = formatDayReadout(day);
                    return (
                      <button
                        key={day.date}
                        type="button"
                        className={`contrib-cell${dimmed ? ' is-dimmed' : ''}${pinned ? ' is-pinned' : ''}`}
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
                ) : levelFilter !== null ? (
                  <>
                    <strong>{countDaysAtLevel(state.data.days, levelFilter)} days</strong> at intensity level {levelFilter} — click swatch again to clear
                  </>
                ) : (
                  state.data.rangeLabel
                )}
              </span>
              {renderLegend(true)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
