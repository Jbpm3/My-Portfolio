import { useEffect, useRef } from 'react';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import './KineticText.css';

interface KineticTextProps {
  readonly text: string;
  readonly maxHop?: number;
  readonly radius?: number;
  readonly className?: string;
  readonly onCharsReady?: (chars: (HTMLSpanElement | null)[]) => void;
  readonly onHoverChange?: (hovering: boolean) => void;
}

export function KineticText({
  text,
  maxHop = 16,
  radius = 150,
  className,
  onCharsReady,
  onHoverChange,
}: KineticTextProps) {
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    onCharsReady?.(charRefs.current);
  }, [onCharsReady, text]);

  const handlePointerEnter = () => {
    onHoverChange?.(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    onHoverChange?.(true);
    const { clientX, clientY } = e;

    for (let i = 0; i < charRefs.current.length; i += 1) {
      const span = charRefs.current[i];
      if (!span) continue;
      const rect = span.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const p = Math.max(0, 1 - dist / radius);
      const lit = p * p * (3 - 2 * p);

      if (lit > 0.004) {
        const dxNorm = Math.max(-1, Math.min(1, dx / radius));
        span.style.setProperty('--lit', lit.toFixed(3));
        span.style.setProperty('--char-y', `${(-lit * maxHop).toFixed(2)}px`);
        span.style.setProperty('--char-s', (1 + lit * 0.14).toFixed(4));
        span.style.setProperty('--char-r', `${(-dxNorm * lit * 7.5).toFixed(2)}deg`);
      } else {
        span.style.setProperty('--lit', '0');
        span.style.setProperty('--char-y', '0px');
        span.style.setProperty('--char-s', '1');
        span.style.setProperty('--char-r', '0deg');
      }
    }
  };

  const handlePointerLeave = () => {
    onHoverChange?.(false);
    for (let i = 0; i < charRefs.current.length; i += 1) {
      const span = charRefs.current[i];
      if (!span) continue;
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  };

  const chars = Array.from(text);

  return (
    <span
      className={className ? `kinetic-text ${className}` : 'kinetic-text'}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {chars.map((ch, idx) => (
        <span
          key={`${idx}-${ch}`}
          ref={(el) => {
            charRefs.current[idx] = el;
          }}
          className="kinetic-char"
          aria-hidden="true"
        >
          {ch === ' ' ? '\u00A0' : ch}
        </span>
      ))}
    </span>
  );
}
