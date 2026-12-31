import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { EXPERIENCE, type ExperienceItem } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { normalizePointer } from '../lib/pointerEffects';
import { SPRING_PRESETS, createChannel, useSpring } from '../lib/spring';
import { PlusCircleIcon } from './Icons';
import { KineticText } from './KineticText';
import './ExperienceAccordion.css';

interface DelayStyle extends CSSProperties { '--delay': string }
interface TagStyle extends CSSProperties { '--tag-delay': string }

function ExpTagPill({ tag, index }: { readonly tag: string; readonly index: number }) {
  const [pressed, setPressed] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { ch, runner } = useSpring(
    () => ({
      x: createChannel(0, SPRING_PRESETS.expTagPos, 0.05, 0.25),
      y: createChannel(0, SPRING_PRESETS.expTagPos, 0.05, 0.25),
      s: createChannel(1, SPRING_PRESETS.expTagScale, 0.001, 0.01),
    }),
    ({ x, y, s }) => setVars(btnRef.current, { '--tag-x': `${x.v.toFixed(2)}px`, '--tag-y': `${y.v.toFixed(2)}px`, '--tag-s': s.v.toFixed(4) }),
    [0, 0, 1],
  );

  const resetPill = () => { ch.x.target = 0; ch.y.target = 0; ch.s.target = 1; runner.kick(); };
  const tagStyle: TagStyle = { '--tag-delay': `${index * 24}ms` };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`coral-pill exp-tag-btn${pressed ? ' is-pressed-active' : ''}`}
      aria-pressed={pressed}
      style={tagStyle}
      onPointerMove={(e) => {
        if (prefersReducedMotion() || !isFinePointer()) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const { px, py } = normalizePointer(e.clientX, e.clientY, r);
        setVars(e.currentTarget, { '--tmx': `${(px * 100).toFixed(1)}%`, '--tmy': `${(py * 100).toFixed(1)}%` });
        ch.x.target = (px - 0.5) * 20; ch.y.target = (py - 0.5) * 14; ch.s.target = 1.12; runner.kick();
      }}
      onPointerDown={(e) => { e.stopPropagation(); if (!prefersReducedMotion()) { ch.s.target = 0.88; ch.s.vel = -1.6; runner.kick(); } }}
      onPointerUp={(e) => { e.stopPropagation(); if (!prefersReducedMotion()) { ch.s.target = isFinePointer() ? 1.12 : 1; ch.s.vel = 2.6; runner.kick(); } }}
      onPointerCancel={resetPill}
      onPointerLeave={resetPill}
      onClick={(e) => {
        e.stopPropagation();
        setPressed((p) => !p);
        if (!prefersReducedMotion()) { ch.s.vel = Math.max(ch.s.vel, 2.4); runner.kick(); }
      }}
    >
      <span className="exp-tag-label">{tag}</span>
    </button>
  );
}

function ExpCard({ item, isOpen, onToggle }: { readonly item: ExperienceItem; readonly isOpen: boolean; readonly onToggle: (id: string) => void }) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prevOpenRef = useRef(isOpen);
  const { ch, runner } = useSpring(
    () => ({
      x: createChannel(0, SPRING_PRESETS.expCardPos, 0.05, 0.25),
      y: createChannel(0, SPRING_PRESETS.expCardPos, 0.05, 0.25),
      s: createChannel(1, SPRING_PRESETS.expCardScale, 0.001, 0.01),
    }),
    ({ x, y, s }) => setVars(cardRef.current, { '--exp-x': `${x.v.toFixed(2)}px`, '--exp-y': `${y.v.toFixed(2)}px`, '--exp-scale': s.v.toFixed(4) }),
    [0, 0, 1],
  );

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (wasOpen === isOpen || prefersReducedMotion()) return;
    ch.s.v = isOpen ? 0.972 : 1.022;
    ch.s.vel = isOpen ? 1.35 : -1.45;
    ch.y.vel = isOpen ? -125 : 118;
    runner.kick();
  }, [ch, isOpen, runner]);

  const panelId = `exp-panel-${item.id}`;
  const buttonId = `exp-btn-${item.id}`;
  const delayStyle: DelayStyle = { '--delay': `${item.delayMs}ms` };

  return (
    <div
      ref={cardRef}
      className={`exp-item frosted-glass reveal${isOpen ? ' is-open' : ''}`}
      style={delayStyle}
      onPointerMove={(e) => {
        if (prefersReducedMotion() || !isFinePointer()) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const { px, py } = normalizePointer(e.clientX, e.clientY, r);
        setVars(e.currentTarget, { '--mx': `${(px * 100).toFixed(1)}%`, '--my': `${(py * 100).toFixed(1)}%` });
        e.currentTarget.classList.add('is-hovered');
        ch.x.target = (px - 0.5) * 16; ch.y.target = (py - 0.5) * 10; ch.s.target = 1.015; runner.kick();
      }}
      onPointerLeave={(e) => {
        e.currentTarget.classList.remove('is-hovered');
        ch.x.target = 0; ch.y.target = 0; ch.s.target = 1; runner.kick();
      }}
    >
      <span className="exp-item-sheen" aria-hidden="true" />
      <button
        type="button"
        className="exp-trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        id={buttonId}
        onClick={() => onToggle(item.id)}
      >
        <span className="exp-identity">
          <span className="exp-badge-mark">
            <img className="exp-badge-logo" src={item.logoUrl} alt={`${item.organization} logo`} width={60} height={60} loading="lazy" decoding="async" />
          </span>
          <span className="exp-title-group">
            <span className="exp-org">{item.organization}</span>
            <span className="exp-role">{item.role}</span>
          </span>
        </span>

        <span className="exp-meta-right">
          <span className="exp-dates-loc">
            <span>{item.dates}</span>
            <span className="exp-loc">{item.location}</span>
          </span>
          <PlusCircleIcon className="exp-icon" />
        </span>
      </button>

      <div className={`exp-panel${isOpen ? ' is-open' : ''}`} id={panelId} role="region" aria-labelledby={buttonId}>
        <div className="exp-panel-inner">
          <div className="exp-panel-body">
            <p className="exp-summary">{item.summary}</p>
            <div className="exp-tags">{item.tags.map((tag, idx) => <ExpTagPill key={tag} tag={tag} index={idx} />)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExperienceAccordion() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const userTouchedRef = useRef<Set<string>>(new Set());
  const autoOpenedRef = useRef(false);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() =>
    prefersReducedMotion() || typeof IntersectionObserver === 'undefined'
      ? new Set(EXPERIENCE.map((item) => item.id))
      : new Set(),
  );

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || autoOpenedRef.current || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    const timers: number[] = [];
    const io = new IntersectionObserver(
      (entries) => {
        if (autoOpenedRef.current || !entries.some((entry) => entry.isIntersecting)) return;
        autoOpenedRef.current = true;
        io.disconnect();
        EXPERIENCE.forEach((item, idx) => {
          timers.push(
            window.setTimeout(() => {
              if (userTouchedRef.current.has(item.id)) return;
              setOpenIds((prev) => {
                if (prev.has(item.id)) return prev;
                const next = new Set(prev);
                next.add(item.id);
                return next;
              });
            }, 40 + idx * 90),
          );
        });
      },
      { rootMargin: '0px 0px 220px 0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  const toggleItem = useCallback((id: string) => {
    userTouchedRef.current.add(id);
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  return (
    <section ref={sectionRef} className="experience-section" id="experience" aria-labelledby="heading-experience">
      <div className="section-inner experience-layout">
        <h2 className="section-title experience-heading reveal" id="heading-experience" aria-label="experience and background">
          <KineticText text="experience and background" maxHop={16} radius={150} />
        </h2>
        <div className="accordion-stack">
          {EXPERIENCE.map((item) => <ExpCard key={item.id} item={item} isOpen={openIds.has(item.id)} onToggle={toggleItem} />)}
        </div>
      </div>
    </section>
  );
}
