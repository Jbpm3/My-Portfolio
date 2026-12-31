import { PROFILE } from '../data/portfolio';
import { createSurfaceMotion } from '../lib/pointerEffects';
import { KineticText } from './KineticText';
import './ContactFooter.css';

interface ContactFooterProps {
  readonly onResumeClick: () => void;
}

const footerLinkMotion = createSurfaceMotion<HTMLAnchorElement>({
  scaleVar: '--fl-s',
  xVar: '--fl-x',
  yVar: '--fl-y',
  hoverScale: 1.08,
  hoverLiftPx: -3,
  magnetX: 8,
  magnetY: 5,
  pressScale: 0.93,
});

export function ContactFooter({ onResumeClick }: ContactFooterProps) {
  return (
    <footer className="footer-section" id="contact" aria-labelledby="heading-contact">
      <div className="section-inner reveal">
        <h2 className="footer-headline" id="heading-contact" aria-label="get in touch">
          <KineticText text="get in touch" maxHop={24} radius={260} />
        </h2>

        <nav className="footer-links" aria-label="Contact and profile links">
          <a className="footer-bracket-link" href={`mailto:${PROFILE.email}`} {...footerLinkMotion}>
            [ email ]
          </a>
          <span className="footer-slash" aria-hidden="true">/</span>
          <a
            className="footer-bracket-link"
            href="#contact"
            {...footerLinkMotion}
            onClick={(e) => {
              e.preventDefault();
              onResumeClick();
            }}
          >
            [ resume ]
          </a>
          <span className="footer-slash" aria-hidden="true">/</span>
          <a
            className="footer-bracket-link"
            href={PROFILE.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            {...footerLinkMotion}
          >
            [ linkedin ]
          </a>
          <span className="footer-slash" aria-hidden="true">/</span>
           <span className="footer-slash" aria-hidden="true">/</span>
          <a
            className="footer-bracket-link"
            href={PROFILE.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            {...footerLinkMotion}
          >
            [ discord ]
          </a>
          <span className="footer-slash" aria-hidden="true">/</span>
          <a
            className="footer-bracket-link"
            href={PROFILE.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            {...footerLinkMotion}
          >
            [ github ]
          </a>
        </nav>

        <p className="footer-copyright">{PROFILE.copyright}</p>
      </div>
    </footer>
  );
}
