import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { hapticTap, isFinePointer, prefersReducedMotion } from '../lib/motion';
import { nextHoldOwner } from '../lib/uiHelpers';
import { KineticText } from './KineticText';
import './ProjectsShowcase.css';

const HOLD_DURATION_MS = 280;
const HOLD_MOVE_LIMIT_PX = 10;
const QUICK_TAP_MS = 140;

interface ProjectsShowcaseProps {
  readonly onOpenProject: (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => void;
  readonly onAnnounce: (message: string) => void;
}

interface HoldCardProps {
  readonly project: ProjectItem;
  readonly index: number;
  readonly delayMs: number;
  readonly onOpenProject: (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => void;
  readonly onHoldChange: (cardId: number, holding: boolean) => void;
  readonly onAnnounce: (message: string) => void;
}

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

function HapticProjectCard({
  project,
  index,
  delayMs,
  onOpenProject,
  onHoldChange,
  onAnnounce,
}: HoldCardProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const holdRef = useRef({
    holding: false,
    completed: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startTime: 0,
    rafId: 0,
    nudgeTimer: 0,
    resetTimer: 0,
  });

  useEffect(() => {
    const state = holdRef.current;
    return () => {
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      if (state.nudgeTimer) window.clearTimeout(state.nudgeTimer);
      if (state.resetTimer) window.clearTimeout(state.resetTimer);
    };
  }, []);

  const setHoldExpansion = (scale: number, liftPx: number) => {
    const el = buttonRef.current;
    if (!el) return;
    el.style.setProperty('--proj-scale', scale.toFixed(4));
    el.style.setProperty('--proj-lift', `${liftPx.toFixed(2)}px`);
  };

  const resetCard = () => {
    onHoldChange(index, false);
    const el = buttonRef.current;
    if (!el) return;
    el.classList.remove('is-holding', 'is-launching');
    setHoldExpansion(1, 0);
  };

  const cancelHold = (allowNudge: boolean) => {
    const state = holdRef.current;
    const el = buttonRef.current;
    if (!state.holding || !el) return;

    const elapsed = performance.now() - state.startTime;
    state.holding = false;
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }

    if (allowNudge && !state.completed && elapsed < QUICK_TAP_MS && !prefersReducedMotion()) {
      onHoldChange(index, false);
      el.classList.remove('is-holding');
      setHoldExpansion(1.04, -5);
      onAnnounce('Hold card briefly to expand project details (or press Enter)');
      if (state.nudgeTimer) window.clearTimeout(state.nudgeTimer);
      state.nudgeTimer = window.setTimeout(() => setHoldExpansion(1, 0), 150);
      return;
    }

    resetCard();
  };

  const stepHold = (now: number) => {
    const state = holdRef.current;
    const el = buttonRef.current;
    if (!state.holding || !el) return;

    const raw = Math.min(1, (now - state.startTime) / HOLD_DURATION_MS);
    let scale = 1;
    let lift = 0;
    if (raw < 0.22) {
      const t = raw / 0.22;
      scale = 1 - 0.035 * Math.sin(t * Math.PI * 0.5);
      lift = -2 * t;
    } else {
      const eased = 1 - Math.pow(1 - (raw - 0.22) / 0.78, 2.1);
      scale = 0.965 + 0.12 * eased;
      lift = -2 - 12 * eased;
    }
    setHoldExpansion(scale, lift);

    if (raw >= 1) {
      state.holding = false;
      state.completed = true;
      state.rafId = 0;
      el.classList.remove('is-holding');
      el.classList.add('is-launching');
      hapticTap(12);
      const rect = stageRef.current?.getBoundingClientRect() ?? el.getBoundingClientRect();
      onOpenProject(index, el, rect);
      if (state.resetTimer) window.clearTimeout(state.resetTimer);
      state.resetTimer = window.setTimeout(resetCard, 240);
      return;
    }

    state.rafId = window.requestAnimationFrame(stepHold);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const state = holdRef.current;
    const el = e.currentTarget;
    if (state.nudgeTimer) window.clearTimeout(state.nudgeTimer);
    if (state.resetTimer) window.clearTimeout(state.resetTimer);

    if (prefersReducedMotion()) {
      state.completed = true;
      onOpenProject(index, el, null);
      return;
    }

    Object.assign(state, {
      holding: true,
      completed: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
    });
    el.classList.remove('is-launching');
    el.classList.add('is-holding');
    onHoldChange(index, true);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture.
    }
    state.rafId = window.requestAnimationFrame(stepHold);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = holdRef.current;
    if (!state.holding || e.pointerId !== state.pointerId) return;
    if (Math.hypot(e.clientX - state.startX, e.clientY - state.startY) > HOLD_MOVE_LIMIT_PX) {
      cancelHold(false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId === holdRef.current.pointerId) cancelHold(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const rect = prefersReducedMotion()
        ? null
        : (stageRef.current?.getBoundingClientRect() ?? e.currentTarget.getBoundingClientRect());
      onOpenProject(index, e.currentTarget, rect);
    }
  };

  const delayStyle: DelayStyle = { '--delay': `${delayMs}ms` };

  return (
    <button
      ref={buttonRef}
      type="button"
      className="project-card reveal"
      style={delayStyle}
      onPointerEnter={(e) => {
        if (prefersReducedMotion() || !isFinePointer() || holdRef.current.holding) return;
        e.currentTarget.style.setProperty('--proj-lift', '-8px');
        e.currentTarget.style.setProperty('--proj-scale', '1.028');
      }}
      onPointerLeave={(e) => {
        if (holdRef.current.holding) return;
        e.currentTarget.style.setProperty('--proj-lift', '0px');
        e.currentTarget.style.setProperty('--proj-scale', '1');
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => cancelHold(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      <div ref={stageRef} className={`project-stage ${project.toneClass} has-logo`}>
        <img
          className="project-logo-img"
          src={project.logoUrl}
          width={project.logoWidth}
          height={project.logoHeight}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </div>
      <p className="project-caption">{project.name}</p>
    </button>
  );
}

export function ProjectsShowcase({ onOpenProject, onAnnounce }: ProjectsShowcaseProps) {
  // Single-owner hold veil prevents multi-touch early veil drop (O-55).
  const [holdingCardId, setHoldingCardId] = useState<number | null>(null);

  const handleHoldChange = useCallback((cardId: number, holding: boolean) => {
    setHoldingCardId((prev) => nextHoldOwner(prev, cardId, holding));
  }, []);

  return (
    <section className="projects-section" id="projects" aria-labelledby="heading-projects">
      <div className="section-inner">
        <div className="projects-header reveal">
          <h2 className="section-title" id="heading-projects" aria-label="projects">
            <KineticText text="projects" maxHop={16} radius={150} />
          </h2>
          <p className="projects-hint">hold an app for more details</p>
        </div>

        <div className="projects-showcase frosted-glass reveal">
          <div className={`hold-focus-veil${holdingCardId !== null ? ' is-active' : ''}`} aria-hidden="true" />
          <div className="projects-grid">
            {PROJECTS.map((project, idx) => (
              <HapticProjectCard
                key={project.id}
                project={project}
                index={idx}
                delayMs={idx % 2 === 0 ? 40 : 110}
                onOpenProject={onOpenProject}
                onHoldChange={handleHoldChange}
                onAnnounce={onAnnounce}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
