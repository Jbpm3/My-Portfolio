import { PROFILE } from '../data/portfolio';
import { createSurfaceMotion } from '../lib/pointerEffects';
import { KineticText } from './KineticText';
import './ContactFooter.css';

const footerLinkMotion = createSurfaceMotion<HTMLElement>({
  scaleVar: '--fl-s',
  xVar: '--fl-x',
  yVar: '--fl-y',
  hoverScale: 1.08,
  hoverLiftPx: -3,
  magnetX: 8,
  magnetY: 5,
  pressScale: 0.93,
});

export function ContactFooter({ onAnnounce }: { readonly onAnnounce: (message: string) => void }) {
  const handleDiscordClick = () => {
    const copied = `Copied Discord username: ${PROFILE.discordHandle}`;
    const fallback = `Discord: ${PROFILE.discordHandle}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(PROFILE.discordHandle).then(() => onAnnounce(copied), () => onAnnounce(fallback));
    } else onAnnounce(fallback);
  };

  return (
    <footer className="footer-section" id="contact" aria-labelledby="heading-contact">
      <div className="section-inner reveal">
        <h2 className="footer-headline" id="heading-contact" aria-label="get in touch">
          <KineticText text="get in touch" maxHop={24} radius={260} />
        </h2>

        <nav className="footer-links" aria-label="Contact and profile links">
          <span className="footer-link-group">
            <a className="footer-bracket-link" href={`mailto:${PROFILE.email}`} {...footerLinkMotion}>
              [ email ]
            </a>
            <span className="footer-slash" aria-hidden="true">/</span>
            <a
              className="footer-bracket-link"
              href={PROFILE.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              {...footerLinkMotion}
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
          </span>
          <span className="footer-slash footer-slash-break" aria-hidden="true">/</span>
          <span className="footer-link-group">
            <a
              className="footer-bracket-link"
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              {...footerLinkMotion}
            >
              [ github ]
            </a>
            <span className="footer-slash" aria-hidden="true">/</span>
            <button
              type="button"
              className="footer-bracket-link footer-bracket-btn"
              aria-label={`Copy Discord username ${PROFILE.discordHandle}`}
              title={`Copy Discord username: ${PROFILE.discordHandle}`}
              onClick={handleDiscordClick}
              {...footerLinkMotion}
            >
              [ discord ]
            </button>
          </span>
        </nav>

        <p className="footer-copyright">{PROFILE.copyright}</p>
      </div>
    </footer>
  );
}
