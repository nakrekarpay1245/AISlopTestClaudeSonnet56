import React from 'react';
import {interpolate} from 'remotion';
import {evolvePath} from '@remotion/paths';
import {makeCircle} from '@remotion/shapes';
import {COLORS, EASE} from '../theme';

export const ScoreRing: React.FC<{
  value: number;
  label: string;
  progress: number;
  accent?: string;
  size?: number;
}> = ({value, label, progress, accent = COLORS.gold, size = 180}) => {
  const radius = size / 2 - 12;
  const circle = makeCircle({radius});
  const draw = evolvePath(progress, circle.path);
  const shown = Math.round(
    interpolate(progress, [0, 1], [0, value], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: EASE.outQuart,
    }),
  );
  return (
    <div style={{width: size, height: size, position: 'relative', flexShrink: 0}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{transform: 'rotate(-90deg)'}}>
        <path d={circle.path} fill="none" stroke="rgba(255,255,255,.10)" strokeWidth={9} />
        <path d={circle.path} fill="none" stroke={accent} strokeWidth={9} strokeLinecap="round" {...draw} />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: COLORS.text,
          fontFamily: 'Inter, sans-serif',
        }}
      >
        <div style={{fontSize: size * 0.29, fontWeight: 900, lineHeight: 1}}>{shown}</div>
        <div style={{fontSize: 13, color: COLORS.muted, marginTop: 8, letterSpacing: 1.5}}>{label}</div>
      </div>
    </div>
  );
};
