import { useEffect, useMemo, useRef } from 'react';
import { resetKineticSpans } from '../lib/choreographer';
import { clamp, isFinePointer, prefersReducedMotion } from '../lib/motion';
import { segmentKineticText } from '../lib/uiHelpers';
import './KineticText.css';

interface KineticTextProps {
  readonly text: string;
  readonly maxHop?: number;
  readonly radius?: number;
  readonly className?: string;
  readonly onCharsReady?: (chars: (HTMLSpanElement | null)[]) => void;
  readonly onHoverChange?: (hovering: boolean) => void;
}

interface CharCenter {
  readonly cx: number;
  readonly cy: number;
}

export function KineticText({
  text,
  maxHop = 16,
  radius = 150,
  className,
  onCharsReady,
  onHoverChange,
}: KineticTextProps) {
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const centersRef = useRef<(CharCenter | null)[] | null>(null);
  const hoveringRef = useRef(false);

  const segments = useMemo(() => segmentKineticText(text), [text]);
  const charCount = useMemo(() => Array.from(text).length, [text]);
  charRefs.current.length = charCount;

  useEffect(() => {
    centersRef.current = null;
    onCharsReady?.(charRefs.current.slice(0, charCount));
  }, [onCharsReady, text, charCount]);

  useEffect(() => {
    const invalidate = () => {
      centersRef.current = null;
    };
    window.addEventListener('resize', invalidate, { passive: true });
    window.addEventListener('scroll', invalidate, { passive: true });
    return () => {
      window.removeEventListener('resize', invalidate);
      window.removeEventListener('scroll', invalidate);
    };
  }, []);

  const measureCenters = () => {
    centersRef.current = charRefs.current.map((span) => {
      if (!span) return null;
      const r = span.getBoundingClientRect();
      return { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5 };
    });
  };

  // Call onHoverChange ONLY on fine-pointer enter/leave/cancel (O-55: zero ref-count leak).
  const handlePointerEnter = () => {
    if (!isFinePointer()) return;
    if (!hoveringRef.current) {
      hoveringRef.current = true;
      rootRef.current?.classList.add('is-hovering');
      onHoverChange?.(true);
    }
    if (!prefersReducedMotion()) measureCenters();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    if (!centersRef.current) measureCenters();
    const centers = centersRef.current;
    if (!centers) return;
    const { clientX, clientY } = e;

    for (let i = 0; i < charRefs.current.length; i += 1) {
      const span = charRefs.current[i];
      const center = centers[i];
      if (!span || !center) continue;
      const dx = clientX - center.cx;
      const dy = clientY - center.cy;
      const p = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
      const lit = p * p * (3 - 2 * p);

      if (lit > 0.004) {
        const dxNorm = clamp(dx / radius, -1, 1);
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

  const clearHover = () => {
    if (hoveringRef.current) {
      hoveringRef.current = false;
      rootRef.current?.classList.remove('is-hovering');
      onHoverChange?.(false);
    }
    centersRef.current = null;
    resetKineticSpans(charRefs.current);
  };

  return (
    <span
      ref={rootRef}
      className={className ? `kinetic-text ${className}` : 'kinetic-text'}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={clearHover}
      onPointerCancel={clearHover}
    >
      {segments.map((seg) =>
        seg.kind === 'space' ? (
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
        ) : (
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
        ),
      )}
    </span>
  );
}
