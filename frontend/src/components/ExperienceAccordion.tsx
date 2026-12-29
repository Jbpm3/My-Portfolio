import { type CSSProperties, useState } from 'react';
import { EXPERIENCE } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ExperienceAccordion.css';

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

export function ExperienceAccordion() {
  // Both items start collapsed by default (O-12).
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    e.currentTarget.style.setProperty('--exp-lift', '-7px');
    e.currentTarget.style.setProperty('--exp-scale', '1.015');
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--exp-lift', '0px');
    e.currentTarget.style.setProperty('--exp-scale', '1');
  };

  return (
    <section className="experience-section" id="experience" aria-labelledby="heading-experience">
      <div className="section-inner experience-layout">
        <h2 className="section-title reveal" id="heading-experience" aria-label="experience">
          <KineticText text="experience" maxHop={16} radius={150} />
        </h2>

        <div className="accordion-stack">
          {EXPERIENCE.map((item) => {
            const isOpen = openIds.has(item.id);
            const panelId = `exp-panel-${item.id}`;
            const buttonId = `exp-btn-${item.id}`;
            const delayStyle: DelayStyle = { '--delay': `${item.delayMs}ms` };

            return (
              <div
                key={item.id}
                className={`exp-item frosted-glass reveal${isOpen ? ' is-open' : ''}`}
                style={delayStyle}
                onPointerEnter={handlePointerEnter}
                onPointerLeave={handlePointerLeave}
              >
                <button
                  type="button"
                  className="exp-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  id={buttonId}
                  onClick={() => toggleItem(item.id)}
                >
                  <span className="exp-identity">
                    <span className="exp-badge-mark" aria-hidden="true" />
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
                        {item.tags.map((tag) => (
                          <span key={tag} className="coral-pill">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
