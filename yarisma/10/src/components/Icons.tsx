import type { CSSProperties } from 'react';

export type IconName = 'sound' | 'muted' | 'fullscreen' | 'minimize' | 'info' | 'arrowRight' | 'arrowUp' | 'arrowDown' | 'arrowLeft' | 'play' | 'pause' | 'restart' | 'trophy' | 'spark' | 'check' | 'close' | 'keyboard' | 'chevronRight' | 'clock' | 'orbit' | 'diagonal';

const paths: Record<IconName, React.ReactNode> = {
  sound: <><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" /></>,
  muted: <><path d="M11 5 6 9H3v6h3l5 4z" /><path d="m16 9 5 6m0-6-5 6" /></>,
  fullscreen: <><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /></>,
  minimize: <><path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  arrowRight: <><path d="M4 12h15m-6-6 6 6-6 6" /></>,
  arrowUp: <><path d="M12 20V4m-6 6 6-6 6 6" /></>,
  arrowDown: <><path d="M12 4v16m-6-6 6 6 6-6" /></>,
  arrowLeft: <><path d="M20 12H4m6-6-6 6 6 6" /></>,
  play: <path d="m8 4 12 8-12 8z" />,
  pause: <><path d="M8 5v14M16 5v14" /></>,
  restart: <><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6" /></>,
  trophy: <><path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v5m-4 3h8m-6-3h4v3" /></>,
  spark: <path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  keyboard: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M7 16h10" /></>,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  orbit: <><circle cx="12" cy="12" r="3" /><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)" /><circle cx="20" cy="7" r="1.5" /></>,
  diagonal: <><path d="M5 19 19 5M6 5h13v13" /></>,
};

export function Icon({ name, size = 20, className = '', style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function SnakeMark({ className = '' }: { className?: string }) {
  return <svg className={className} width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <path d="M31 9H18c-6 0-9 4-9 8 0 4 3 7 8 7h8c4 0 6 2 6 5s-2 6-6 6H12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <path d="M28 9h3" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
    <circle cx="29" cy="7.8" r="1" fill="#17171f" /><circle cx="29" cy="10.2" r="1" fill="#17171f" />
    <path d="m37 5 1.2 3.8L42 10l-3.8 1.2L37 15l-1.2-3.8L32 10l3.8-1.2z" fill="#f6a06e" />
  </svg>;
}

export function SeedMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="m16 2 3.7 10.3L30 16l-10.3 3.7L16 30l-3.7-10.3L2 16l10.3-3.7z" fill="currentColor" />
    <path d="M16 5v22M5 16h22" stroke="currentColor" strokeWidth="1" opacity=".3" />
  </svg>;
}
