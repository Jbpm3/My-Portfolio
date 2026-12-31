import { type CSSProperties, useEffect, useRef } from 'react';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { hapticTap, isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ProjectsShowcase.css';

interface ProjectsShowcaseProps {
  readonly onOpenProject: (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => void;
}

interface ProjectCardProps {
  readonly project: ProjectItem;
  readonly index: number;
  readonly delayMs: number;
  readonly onOpenProject: (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => void;
}

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

function ProjectCard({ project, index, delayMs, onOpenProject }: ProjectCardProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const launchTimerRef = useRef(0);
  const hoveredRef = useRef(false);

  useEffect(() => () => {
    if (launchTimerRef.current) window.clearTimeout(launchTimerRef.current);
  }, []);

  const setCardPose = (scale: number, liftPx: number) => {
    const el = buttonRef.current;
    if (!el) return;
    el.style.setProperty('--proj-scale', scale.toFixed(4));
    el.style.setProperty('--proj-lift', `${liftPx.toFixed(2)}px`);
  };

  const resetPose = () => {
    if (hoveredRef.current && isFinePointer() && !prefersReducedMotion()) {
      setCardPose(1.028, -8);
    } else {
      setCardPose(1, 0);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    if (launchTimerRef.current) window.clearTimeout(launchTimerRef.current);
    if (prefersReducedMotion()) {
      onOpenProject(index, el, null);
      return;
    }
    el.classList.add('is-launching');
    hapticTap(10);
    const rect = stageRef.current?.getBoundingClientRect() ?? el.getBoundingClientRect();
    onOpenProject(index, el, rect);
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = 0;
      el.classList.remove('is-launching');
      resetPose();
    }, 240);
  };

  const delayStyle: DelayStyle = { '--delay': `${delayMs}ms` };

  return (
    <button
      ref={buttonRef}
      type="button"
      className="project-card reveal"
      aria-label={project.name}
      style={delayStyle}
      onPointerEnter={() => {
        hoveredRef.current = true;
        if (prefersReducedMotion() || !isFinePointer()) return;
        setCardPose(1.028, -8);
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        setCardPose(1, 0);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || prefersReducedMotion()) return;
        setCardPose(0.965, 0);
      }}
      onPointerUp={resetPose}
      onPointerCancel={() => {
        hoveredRef.current = false;
        setCardPose(1, 0);
      }}
      onClick={handleClick}
    >
      <div ref={stageRef} className={`project-stage ${project.toneClass} has-logo`}>
        <img
          className="project-logo-img"
          src={project.logoUrl}
          width={project.logoWidth}
          height={project.logoHeight}
          alt={`${project.name} logo`}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </div>
      <p className="project-caption">{project.name}</p>
    </button>
  );
}

export function ProjectsShowcase({ onOpenProject }: ProjectsShowcaseProps) {
  return (
    <section className="projects-section" id="projects" aria-labelledby="heading-projects">
      <div className="section-inner">
        <div className="projects-header reveal">
          <h2 className="section-title" id="heading-projects" aria-label="projects">
            <KineticText text="projects" maxHop={16} radius={150} />
          </h2>
          <p className="projects-hint">click a project for details</p>
        </div>

        <div className="projects-showcase frosted-glass reveal">
          <div className="projects-grid">
            {PROJECTS.map((project, idx) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={idx}
                delayMs={idx % 2 === 0 ? 40 : 110}
                onOpenProject={onOpenProject}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
