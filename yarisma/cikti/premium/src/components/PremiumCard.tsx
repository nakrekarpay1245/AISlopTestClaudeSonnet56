import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {springTiming} from '@remotion/transitions';
import {COLORS} from '../theme';

export const PremiumCard: React.FC<{
  children: React.ReactNode;
  delay?: number;
  accent?: string;
  style?: React.CSSProperties;
}> = ({children, delay = 0, accent = COLORS.cyan, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const localFrame = Math.max(0, frame - delay);
  const timing = springTiming({durationInFrames: 30, config: {damping: 200}});
  const enter = timing.getProgress({fps, frame: localFrame});
  const opacity = interpolate(frame, [delay, delay + 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(enter, [0, 1], [0.94, 1]);
  const translateY = interpolate(enter, [0, 1], [28, 0]);
  const ambientY = Math.sin(frame / 22 + delay) * 4;
  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        border: `1px solid ${accent}55`,
        borderRadius: 24,
        background: 'rgba(7,16,31,.88)',
        boxShadow: '0 18px 60px rgba(0,0,0,.24)',
        opacity,
        transform: `translateY(${translateY + ambientY}px) scale(${scale})`,
        transformOrigin: 'center',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
