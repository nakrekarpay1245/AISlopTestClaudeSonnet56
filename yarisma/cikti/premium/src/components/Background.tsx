import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise2D} from '@remotion/noise';
import {COLORS} from '../theme';

export const Background: React.FC<{children?: React.ReactNode; accent?: string}> = ({
  children,
  accent = COLORS.cyan,
}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const dots = Array.from({length: 42}, (_, i) => {
    const x = (noise2D('premium-x', i, frame * 0.02) + 1) * width * 0.5;
    const y = (noise2D('premium-y', i, frame * 0.016) + 1) * height * 0.5;
    const radius = 1 + (noise2D('premium-r', i, 4) + 1) * 1.4;
    const opacity = 0.12 + (noise2D('premium-o', i, frame * 0.004) + 1) * 0.12;
    return {x, y, radius, opacity, key: i};
  });

  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        background: `radial-gradient(ellipse at 50% 35%, ${COLORS.panelLight} 0%, ${COLORS.ink} 58%, ${COLORS.inkDeep} 100%)`,
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.20,
          backgroundImage: `linear-gradient(${accent}22 1px, transparent 1px), linear-gradient(90deg, ${accent}22 1px, transparent 1px)`,
          backgroundSize: '80px 80px',
          transform: `translate(${Math.sin(frame / 24) * 12}px, ${Math.cos(frame / 30) * 16}px)`,
        }}
      />
      <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
        {dots.map((dot) => (
          <circle key={dot.key} cx={dot.x} cy={dot.y} r={dot.radius} fill={accent} opacity={dot.opacity} />
        ))}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: 'radial-gradient(ellipse at center, transparent 42%, rgba(2,6,15,.72) 100%)',
        }}
      />
      {children}
    </AbsoluteFill>
  );
};
