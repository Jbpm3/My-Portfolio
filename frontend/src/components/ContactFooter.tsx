import { PROFILE } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ContactFooter.css';

interface ContactFooterProps {
  readonly onResumeClick: () => void;
}

function handleLinkPointerMove(e: React.PointerEvent<HTMLAnchorElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
  const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
  el.style.setProperty('--fl-x', `${(nx * 8).toFixed(2)}px`);
  el.style.setProperty('--fl-y', `${(ny * 5 - 3).toFixed(2)}px`);
  el.style.setProperty('--fl-s', '1.08');
}

function handleLinkPointerDown(e: React.PointerEvent<HTMLAnchorElement>) {
  if (prefersReducedMotion()) return;
  e.currentTarget.style.setProperty('--fl-s', '0.93');
}

function handleLinkPointerUp(e: React.PointerEvent<HTMLAnchorElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  e.currentTarget.style.setProperty('--fl-s', '1.08');
}

function handleLinkPointerLeave(e: React.PointerEvent<HTMLAnchorElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--fl-x', '0px');
  el.style.setProperty('--fl-y', '0px');
  el.style.setProperty('--fl-s', '1');
}

export function ContactFooter({ onResumeClick }: ContactFooterProps) {
  const linkMotion = {
    onPointerMove: handleLinkPointerMove,
    onPointerDown: handleLinkPointerDown,
    onPointerUp: handleLinkPointerUp,
    onPointerLeave: handleLinkPointerLeave,
  };

  return (
    <footer className="footer-section" id="contact" aria-labelledby="heading-contact">
      <div className="section-inner reveal">
        <h2 className="footer-headline" id="heading-contact" aria-label="get in touch">
          <KineticText text="get in touch" maxHop={24} radius={260} />
        </h2>

        <nav className="footer-links" aria-label="Contact and profile links">
          <a className="footer-bracket-link" href={`mailto:${PROFILE.email}`} {...linkMotion}>
            [ email ]
          </a>
          <span className="footer-slash" aria-hidden="true">
            /
          </span>
          <a
            className="footer-bracket-link"
            href="#contact"
            {...linkMotion}
            onClick={(e) => {
              e.preventDefault();
              onResumeClick();
            }}
          >
            [ resume ]
          </a>
          <span className="footer-slash" aria-hidden="true">
            /
          </span>
          <a
            className="footer-bracket-link"
            href={PROFILE.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            {...linkMotion}
          >
            [ linkedin ]
          </a>
          <span className="footer-slash" aria-hidden="true">
            /
          </span>
          <a
            className="footer-bracket-link"
            href={PROFILE.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            {...linkMotion}
          >
            [ github ]
          </a>
        </nav>

        <p className="footer-copyright">{PROFILE.copyright}</p>
      </div>
    </footer>
  );
}
