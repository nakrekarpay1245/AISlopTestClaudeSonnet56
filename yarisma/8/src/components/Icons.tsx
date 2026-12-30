import type { JSX } from "react";

const base = "h-[0.95cqw] w-[0.95cqw]";

export function IconSoundOn(): JSX.Element {
  return (
    <svg className={base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.2L12 5.4v13.2L7.2 14.5H4z" />
      <path d="M15.6 9.2a4 4 0 0 1 0 5.6" />
      <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
    </svg>
  );
}

export function IconSoundOff(): JSX.Element {
  return (
    <svg className={base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.2L12 5.4v13.2L7.2 14.5H4z" />
      <path d="M16 9.6l4.4 4.8M20.4 9.6L16 14.4" />
    </svg>
  );
}

export function IconPause(): JSX.Element {
  return (
    <svg className={base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
      <path d="M9.5 5.5v13M14.5 5.5v13" />
    </svg>
  );
}

export function IconPlay(): JSX.Element {
  return (
    <svg className={base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.5 5.6l9.8 6.4-9.8 6.4z" />
    </svg>
  );
}

export function IconRestart(): JSX.Element {
  return (
    <svg className={base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M19.2 12a7.2 7.2 0 1 1-2.5-5.5" />
      <path d="M19.6 4.6v4.2h-4.2" />
    </svg>
  );
}

/** Small four-point star used as a decorative glyph. */
export function Diamond({ className = "" }: { className?: string }): JSX.Element {
  return (
    <span
      className={`inline-block h-[0.42cqw] w-[0.42cqw] rotate-45 bg-current ${className}`}
      aria-hidden="true"
    />
  );
}
