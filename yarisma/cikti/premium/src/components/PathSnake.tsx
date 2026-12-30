import React from 'react';
import {evolvePath, getLength, getPointAtLength} from '@remotion/paths';
import {COLORS} from '../theme';

const SNAKE_PATH = 'M 34 250 C 130 40, 220 390, 330 170 S 500 40, 590 210 S 730 350, 820 110';

export const PathSnake: React.FC<{progress: number; width?: number; height?: number; color?: string}> = ({
  progress,
  width = 860,
  height = 400,
  color = COLORS.cyan,
}) => {
  const length = getLength(SNAKE_PATH);
  const draw = evolvePath(progress, SNAKE_PATH);
  const point = getPointAtLength(SNAKE_PATH, length * progress);
  return (
    <svg width={width} height={height} viewBox="0 0 860 400" style={{overflow: 'visible'}}>
      <path d={SNAKE_PATH} fill="none" stroke="rgba(125,226,255,.12)" strokeWidth={22} strokeLinecap="round" />
      <path d={SNAKE_PATH} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" {...draw} />
      <path d={SNAKE_PATH} fill="none" stroke="#e6fbff" strokeWidth={3} strokeLinecap="round" {...draw} strokeDasharray="2 22" />
      {point ? <circle cx={point.x} cy={point.y} r={15} fill={COLORS.gold} /> : null}
    </svg>
  );
};
