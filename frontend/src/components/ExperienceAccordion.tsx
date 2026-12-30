import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { EXPERIENCE, type ExperienceItem } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ExperienceAccordion.css';

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

interface TagStyle extends CSSProperties {
  '--tag-delay': string;
}

interface SpringState {
  x: number;
  vx: number;
  tx: number;
  y: number;
  vy: number;
  ty: number;
  s: number;
  vs: number;
  ts: number;
  rafId: number;
  lastTime: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function ExpTagPill({ tag, index }: { readonly tag: string; readonly index: number }) {
  const [pressed, setPressed] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const springRef = useRef<SpringState>({
    x: 0,
    vx: 0,
    tx: 0,
    y: 0,
    vy: 0,
    ty: 0,
    s: 1,
    vs: 0,
    ts: 1,
    rafId: 0,
    lastTime: 0,
  });

  useEffect(() => {
    const sp = springRef.current;
    return () => {
      if (sp.rafId) window.cancelAnimationFrame(sp.rafId);
    };
  }, []);

  const applyTransform = useCallback(() => {
    const el = btnRef.current;
    const sp = springRef.current;
    if (!el) return;
    el.style.setProperty('--tag-x', `${sp.x.toFixed(2)}px`);
    el.style.setProperty('--tag-y', `${sp.y.toFixed(2)}px`);
    el.style.setProperty('--tag-s', sp.s.toFixed(4));
  }, []);

  const kickSpring = useCallback(() => {
    const sp = springRef.current;
    if (prefersReducedMotion()) {
      sp.x = 0;
      sp.y = 0;
      sp.s = 1;
      sp.tx = 0;
      sp.ty = 0;
      sp.ts = 1;
      sp.vx = 0;
      sp.vy = 0;
      sp.vs = 0;
      applyTransform();
      return;
    }
    if (sp.rafId) return;
    sp.lastTime = 0;

    const step = (now: number) => {
      const dt = sp.lastTime ? Math.min(0.032, (now - sp.lastTime) / 1000) : 0.016;
      sp.lastTime = now;

      sp.vx += ((sp.tx - sp.x) * 340 - sp.vx * 14.5) * dt;
      sp.x += sp.vx * dt;
      sp.vy += ((sp.ty - sp.y) * 340 - sp.vy * 14.5) * dt;
      sp.y += sp.vy * dt;
      sp.vs += ((sp.ts - sp.s) * 360 - sp.vs * 14.5) * dt;
      sp.s += sp.vs * dt;

      const settled =
        Math.abs(sp.tx - sp.x) < 0.05 &&
        Math.abs(sp.vx) < 0.25 &&
        Math.abs(sp.ty - sp.y) < 0.05 &&
        Math.abs(sp.vy) < 0.25 &&
        Math.abs(sp.ts - sp.s) < 0.001 &&
        Math.abs(sp.vs) < 0.01;

      if (settled) {
        sp.x = sp.tx;
        sp.vx = 0;
        sp.y = sp.ty;
        sp.vy = 0;
        sp.s = sp.ts;
        sp.vs = 0;
        sp.rafId = 0;
        sp.lastTime = 0;
        applyTransform();
        return;
      }

      applyTransform();
      sp.rafId = window.requestAnimationFrame(step);
    };

    sp.rafId = window.requestAnimationFrame(step);
  }, [applyTransform]);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    el.style.setProperty('--tmx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--tmy', `${(py * 100).toFixed(1)}%`);
    const sp = springRef.current;
    sp.tx = (px - 0.5) * 20;
    sp.ty = (py - 0.5) * 14;
    sp.ts = 1.12;
    kickSpring();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (prefersReducedMotion()) return;
    const sp = springRef.current;
    sp.ts = 0.88;
    sp.vs = -1.6;
    kickSpring();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (prefersReducedMotion()) return;
    const sp = springRef.current;
    sp.ts = isFinePointer() ? 1.12 : 1;
    sp.vs = 2.6;
    kickSpring();
  };

  const handlePointerLeave = () => {
    const sp = springRef.current;
    sp.tx = 0;
    sp.ty = 0;
    sp.ts = 1;
    kickSpring();
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setPressed((prev) => !prev);
    if (!prefersReducedMotion()) {
      const sp = springRef.current;
      sp.vs = Math.max(sp.vs, 2.4);
      kickSpring();
    }
  };

  const tagStyle: TagStyle = { '--tag-delay': `${index * 48}ms` };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`coral-pill exp-tag-btn${pressed ? ' is-pressed-active' : ''}`}
      aria-pressed={pressed}
      style={tagStyle}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
    >
      <span className="exp-tag-label">{tag}</span>
    </button>
  );
}

function ExpCard({
  item,
  isOpen,
  onToggle,
}: {
  readonly item: ExperienceItem;
  readonly isOpen: boolean;
  readonly onToggle: (id: string) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const springRef = useRef<SpringState>({
    x: 0,
    vx: 0,
    tx: 0,
    y: 0,
    vy: 0,
    ty: 0,
    s: 1,
    vs: 0,
    ts: 1,
    rafId: 0,
    lastTime: 0,
  });

  useEffect(() => {
    const sp = springRef.current;
    return () => {
      if (sp.rafId) window.cancelAnimationFrame(sp.rafId);
    };
  }, []);

  const applyCardTransform = useCallback(() => {
    const el = cardRef.current;
    const sp = springRef.current;
    if (!el) return;
    el.style.setProperty('--exp-x', `${sp.x.toFixed(2)}px`);
    el.style.setProperty('--exp-y', `${sp.y.toFixed(2)}px`);
    el.style.setProperty('--exp-scale', sp.s.toFixed(4));
  }, []);

  const kickSpring = useCallback(() => {
    const sp = springRef.current;
    if (prefersReducedMotion()) {
      sp.x = 0;
      sp.y = 0;
      sp.s = 1;
      sp.tx = 0;
      sp.ty = 0;
      sp.ts = 1;
      sp.vx = 0;
      sp.vy = 0;
      sp.vs = 0;
      applyCardTransform();
      return;
    }
    if (sp.rafId) return;
    sp.lastTime = 0;

    const step = (now: number) => {
      const dt = sp.lastTime ? Math.min(0.032, (now - sp.lastTime) / 1000) : 0.016;
      sp.lastTime = now;

      // Underdamped bouncy spring (k=260, c=13.5) for magnetic follow + lively expand/contract bounce
      sp.vx += ((sp.tx - sp.x) * 260 - sp.vx * 13.5) * dt;
      sp.x += sp.vx * dt;
      sp.vy += ((sp.ty - sp.y) * 260 - sp.vy * 13.5) * dt;
      sp.y += sp.vy * dt;
      sp.vs += ((sp.ts - sp.s) * 280 - sp.vs * 13.2) * dt;
      sp.s += sp.vs * dt;

      const settled =
        Math.abs(sp.tx - sp.x) < 0.05 &&
        Math.abs(sp.vx) < 0.25 &&
        Math.abs(sp.ty - sp.y) < 0.05 &&
        Math.abs(sp.vy) < 0.25 &&
        Math.abs(sp.ts - sp.s) < 0.001 &&
        Math.abs(sp.vs) < 0.01;

      if (settled) {
        sp.x = sp.tx;
        sp.vx = 0;
        sp.y = sp.ty;
        sp.vy = 0;
        sp.s = sp.ts;
        sp.vs = 0;
        sp.rafId = 0;
        sp.lastTime = 0;
        applyCardTransform();
        return;
      }

      applyCardTransform();
      sp.rafId = window.requestAnimationFrame(step);
    };

    sp.rafId = window.requestAnimationFrame(step);
  }, [applyCardTransform]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.classList.add('is-hovered');

    const sp = springRef.current;
    sp.tx = (px - 0.5) * 16; // ±8px X
    sp.ty = (py - 0.5) * 10; // ±5px Y
    sp.ts = 1.015;
    kickSpring();
  };

  const handleCardPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.classList.remove('is-hovered');
    const sp = springRef.current;
    sp.tx = 0;
    sp.ty = 0;
    sp.ts = 1;
    kickSpring();
  };

  const handleTriggerClick = () => {
    const willOpen = !isOpen;
    onToggle(item.id);

    if (!prefersReducedMotion()) {
      const sp = springRef.current;
      if (willOpen) {
        // Noticeable upward spring-overshoot bounce on expand
        sp.s = 0.972;
        sp.vs = 1.35;
        sp.vy = -125;
      } else {
        // Noticeable rubbery squish-rebound bounce on contract
        sp.s = 1.022;
        sp.vs = -1.45;
        sp.vy = 118;
      }
      kickSpring();
    }
  };

  const panelId = `exp-panel-${item.id}`;
  const buttonId = `exp-btn-${item.id}`;
  const delayStyle: DelayStyle = { '--delay': `${item.delayMs}ms` };

  return (
    <div
      ref={cardRef}
      className={`exp-item frosted-glass reveal${isOpen ? ' is-open' : ''}`}
      style={delayStyle}
      onPointerMove={handleCardPointerMove}
      onPointerLeave={handleCardPointerLeave}
    >
      <span className="exp-item-sheen" aria-hidden="true" />
      <button
        type="button"
        className="exp-trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        id={buttonId}
        onClick={handleTriggerClick}
      >
        <span className="exp-identity">
          <span className="exp-badge-mark" aria-hidden="true">
            <img
              className="exp-badge-logo"
              src={item.logoUrl}
              alt=""
              width={60}
              height={60}
              decoding="async"
            />
          </span>
          <span>
            <span className="exp-org">{item.organization}</span>
            <span className="exp-role">{item.role}</span>
          </span>
        </span>

        <span className="exp-meta-right">
          <span className="exp-dates-loc">
            <span>{item.dates}</span>
            <span className="exp-loc">{item.location}</span>
          </span>
          <svg
            className="exp-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line className="plus-v" x1="12" y1="8" x2="12" y2="16" />
          </svg>
        </span>
      </button>

      <div
        className={`exp-panel${isOpen ? ' is-open' : ''}`}
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
      >
        <div className="exp-panel-inner">
          <div className="exp-panel-body">
            <p className="exp-summary">{item.summary}</p>
            <div className="exp-tags">
              {item.tags.map((tag, idx) => (
                <ExpTagPill key={tag} tag={tag} index={idx} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExperienceAccordion() {
  // Both items start collapsed by default (O-12).
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());

  const toggleItem = useCallback((id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  return (
    <section className="experience-section" id="experience" aria-labelledby="heading-experience">
      <div className="section-inner experience-layout">
        <h2
          className="section-title experience-heading reveal"
          id="heading-experience"
          aria-label="experience and background"
        >
          <KineticText text="experience and background" maxHop={16} radius={150} />
        </h2>

        <div className="accordion-stack">
          {EXPERIENCE.map((item) => (
            <ExpCard
              key={item.id}
              item={item}
              isOpen={openIds.has(item.id)}
              onToggle={toggleItem}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
