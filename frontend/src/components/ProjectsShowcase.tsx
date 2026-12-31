import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ProjectsShowcase.css';

const HOLD_DURATION_MS = 280;
const HOLD_MOVE_LIMIT_PX = 10;
const QUICK_TAP_MS = 140;

interface ProjectsShowcaseProps {
  readonly onOpenProject: (
    index: number,
    trigger: HTMLButtonElement,
    originRect: DOMRect | null,
  ) => void;
  readonly onAnnounce: (message: string) => void;
}

interface HoldCardProps {
  readonly project: ProjectItem;
  readonly index: number;
  readonly delayMs: number;
  readonly onOpenProject: (
    index: number,
    trigger: HTMLButtonElement,
    originRect: DOMRect | null,
  ) => void;
  readonly onHoldChange: (holding: boolean) => void;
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
    const el = buttonRef.current;
    onHoldChange(false);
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
      onHoldChange(false);
      el.classList.remove('is-holding');
      setHoldExpansion(1.04, -5);
      onAnnounce('Hold card briefly to expand project details (or press Enter)');
      if (state.nudgeTimer) window.clearTimeout(state.nudgeTimer);
      state.nudgeTimer = window.setTimeout(() => {
        setHoldExpansion(1, 0);
      }, 150);
      return;
    }

    resetCard();
  };

  const stepHold = (now: number) => {
    const state = holdRef.current;
    const el = buttonRef.current;
    if (!state.holding || !el) return;

    const raw = Math.min(1, (now - state.startTime) / HOLD_DURATION_MS);

    // Brief tactile dip (0..0.22), then smooth physical outward swell (0.22..1.0 -> 1.085)
    let scale = 1;
    let lift = 0;
    if (raw < 0.22) {
      const t = raw / 0.22;
      scale = 1 - 0.035 * Math.sin(t * Math.PI * 0.5);
      lift = -2 * t;
    } else {
      const t = (raw - 0.22) / 0.78;
      const eased = 1 - Math.pow(1 - t, 2.1);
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
      if (typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // Ignore devices/browsers that block haptic vibration.
        }
      }
      const rect = stageRef.current?.getBoundingClientRect() ?? el.getBoundingClientRect();
      onOpenProject(index, el, rect);
      if (state.resetTimer) window.clearTimeout(state.resetTimer);
      state.resetTimer = window.setTimeout(() => {
        resetCard();
      }, 240);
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

    state.holding = true;
    state.completed = false;
    state.pointerId = e.pointerId;
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.startTime = performance.now();

    el.classList.remove('is-launching');
    el.classList.add('is-holding');
    onHoldChange(true);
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
    if (e.pointerId !== holdRef.current.pointerId) return;
    cancelHold(true);
  };

  const handlePointerCancel = () => {
    cancelHold(false);
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !isFinePointer() || holdRef.current.holding) return;
    e.currentTarget.style.setProperty('--proj-lift', '-8px');
    e.currentTarget.style.setProperty('--proj-scale', '1.028');
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (holdRef.current.holding) return;
    e.currentTarget.style.setProperty('--proj-lift', '0px');
    e.currentTarget.style.setProperty('--proj-scale', '1');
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
  const { device } = project;

  return (
    <button
      ref={buttonRef}
      type="button"
      className="project-card reveal"
      style={delayStyle}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={stageRef}
        className={`project-stage ${project.toneClass}${project.logoUrl ? ' has-logo' : ''}`}
      >
        {project.logoUrl ? (
          <img
            className="project-logo-img"
            src={project.logoUrl}
            width={project.logoWidth}
            height={project.logoHeight}
            alt=""
            aria-hidden="true"
            decoding="async"
            draggable={false}
          />
        ) : (
          <svg className="device-svg" viewBox="0 0 340 410" aria-hidden="true">
            <rect
              x="6"
              y="6"
              width="328"
              height="430"
              rx="46"
              fill="var(--surface-device-bezel)"
              stroke="var(--primary-600)"
              strokeWidth="2.5"
            />
            <rect x="18" y="18" width="304" height="418" rx="36" fill="var(--primary-50)" />
            <rect x="128" y="28" width="84" height="20" rx="10" fill="var(--surface-device-bezel)" />
            <text x="36" y="42" fill="var(--primary-800)" fontSize="11" fontWeight="600">
              {device.statusLeft}
            </text>
            <text x="246" y="42" fill="var(--primary-600)" fontSize="11" fontWeight="600">
              {device.statusRight}
            </text>
            <text x="36" y="84" fill="var(--primary-600)" fontSize="11" fontWeight="500">
              {device.kicker}
            </text>
            <text x="36" y="108" fill="var(--primary-900)" fontSize="18" fontWeight="600">
              {device.heading}
            </text>
            <rect x="36" y="126" width="268" height="106" rx="16" fill="var(--primary-100)" />
            {device.bars.map((bar) => (
              <rect
                key={bar.x}
                x={bar.x}
                y={bar.y}
                width="28"
                height={bar.height}
                rx="5"
                fill={bar.accent ? 'var(--accent-500)' : 'var(--primary-700)'}
              />
            ))}
            <rect x="18" y="250" width="304" height="186" rx="28" fill="var(--surface-device-dark)" />
            {device.kpis.map((kpi) => (
              <g key={kpi.x}>
                <text x={kpi.x} y="286" fill="var(--accent-400)" fontSize="16" fontWeight="600">
                  {kpi.value}
                </text>
                <text x={kpi.x} y="306" fill="var(--primary-200)" fontSize="11">
                  {kpi.label}
                </text>
              </g>
            ))}
            <rect x="36" y="330" width="268" height="34" rx="10" fill="var(--primary-800)" />
            <text x="50" y="351" fill="var(--primary-100)" fontSize="12" fontWeight="500">
              {device.line1}
            </text>
            <rect x="36" y="374" width="268" height="34" rx="10" fill="var(--primary-800)" />
            <text x="50" y="395" fill="var(--primary-200)" fontSize="12">
              {device.line2}
            </text>
          </svg>
        )}
      </div>
      <p className="project-caption">{project.name}</p>
    </button>
  );
}

export function ProjectsShowcase({ onOpenProject, onAnnounce }: ProjectsShowcaseProps) {
  const [isHoldingCard, setIsHoldingCard] = useState(false);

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
          <div
            className={`hold-focus-veil${isHoldingCard ? ' is-active' : ''}`}
            aria-hidden="true"
          />
          <div className="projects-grid">
            {PROJECTS.map((project, idx) => (
              <HapticProjectCard
                key={project.id}
                project={project}
                index={idx}
                delayMs={idx % 2 === 0 ? 40 : 110}
                onOpenProject={onOpenProject}
                onHoldChange={setIsHoldingCard}
                onAnnounce={onAnnounce}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
