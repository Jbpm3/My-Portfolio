import type { Ref } from 'react';
import type { CredentialIssuer } from '../data/portfolio';

interface IconProps {
  readonly size?: number;
  readonly className?: string;
  readonly strokeWidth?: number;
  readonly svgRef?: Ref<SVGSVGElement>;
}

const baseProps = (size: number, strokeWidth: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export function DownIcon({ size = 22, className, svgRef }: IconProps) {
  return (
    <svg ref={svgRef} {...baseProps(size, 2, className)}>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  );
}

export function ForwardIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size, 2, className)}>
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export function BackIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size, 2, className)}>
      <path d="M19 12H5m6 6-6-6 6-6" />
    </svg>
  );
}

export function ExternalArrowIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, 2, className)}>
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}

export function CloseIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, 2, className)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function ReplayIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size, 2, className)}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function ChevronMarkerIcon({ size = 12, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 2.5 8 6 4 9.5" />
    </svg>
  );
}

export function StepArrowIcon({ dir }: { readonly dir: 'prev' | 'next' }) {
  return (
    <svg {...baseProps(24, 1.8)}>
      {dir === 'prev' ? (
        <>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </>
      ) : (
        <>
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </>
      )}
    </svg>
  );
}

export function PlusCircleIcon({ className }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="8" y1="12" x2="16" y2="12" />
      <line className="plus-v" x1="12" y1="8" x2="12" y2="16" />
    </svg>
  );
}

export function IssuerLogo({ issuer }: { readonly issuer: CredentialIssuer }) {
  switch (issuer) {
    case 'cisco':
      return (
        <svg viewBox="0 0 36 24" fill="none" aria-hidden="true">
          <rect x="2" y="12" width="2.4" height="6" rx="1.2" fill="currentColor" />
          <rect x="6.5" y="8" width="2.4" height="10" rx="1.2" fill="currentColor" />
          <rect x="11" y="4" width="2.4" height="15" rx="1.2" fill="var(--accent-400)" />
          <rect x="15.5" y="9" width="2.4" height="9" rx="1.2" fill="currentColor" />
          <rect x="20" y="12" width="2.4" height="6" rx="1.2" fill="currentColor" />
          <rect x="24.5" y="8" width="2.4" height="10" rx="1.2" fill="currentColor" />
          <rect x="29" y="4" width="2.4" height="15" rx="1.2" fill="var(--accent-400)" />
          <rect x="33.5" y="11" width="2.4" height="7" rx="1.2" fill="currentColor" />
        </svg>
      );
    case 'datacamp':
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path d="M7 5.5v17l9.5-5.6V11.1L7 5.5Z" stroke="var(--accent-400)" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M16.5 11.1 22 8v12l-5.5-3.1" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'nasa':
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5 17.5C9.5 11 17 8.5 23.5 9.5" stroke="var(--accent-400)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9.5 19.5 15 8.5l4 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20.5" cy="17.5" r="1.3" fill="var(--accent-300)" />
        </svg>
      );
    default: {
      const _exhaustive: never = issuer;
      return _exhaustive;
    }
  }
}
