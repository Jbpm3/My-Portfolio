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

  const chars = Array.from(text);
  charRefs.current.length = chars.length;

  useEffect(() => {
    onCharsReady?.(charRefs.current.slice(0, chars.length));
  }, [onCharsReady, text, chars.length]);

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

  // Group non-space characters into words so multi-word headings wrap cleanly at word boundaries.
  const segments: Array<
    { readonly kind: 'space'; readonly index: number } | { readonly kind: 'word'; readonly items: Array<{ readonly ch: string; readonly index: number }> }
  > = [];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    if (ch === ' ') {
      segments.push({ kind: 'space', index: i });
    } else {
      const last = segments[segments.length - 1];
      if (last && last.kind === 'word') {
        last.items.push({ ch, index: i });
      } else {
        segments.push({ kind: 'word', items: [{ ch, index: i }] });
      }
    }
  }

  return (
    <span
      className={className ? `kinetic-text ${className}` : 'kinetic-text'}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {segments.map((seg) => {
        if (seg.kind === 'space') {
          return (
            <span
              key={`sp-${seg.index}`}
              ref={(el) => {
                charRefs.current[seg.index] = el;
              }}
              className="kinetic-char kinetic-space"
              aria-hidden="true"
            >
              {' '}
            </span>
          );
        }
        return (
          <span key={`w-${seg.items[0]?.index ?? 0}`} className="kinetic-word">
            {seg.items.map(({ ch, index }) => (
              <span
                key={`${index}-${ch}`}
                ref={(el) => {
                  charRefs.current[index] = el;
                }}
                className="kinetic-char"
                aria-hidden="true"
              >
                {ch}
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
}
