import React from 'react';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getWaveformPortion, useAudioData} from '@remotion/media-utils';
import {noise2D} from '@remotion/noise';
import {COLORS} from '../theme';

export const Waveform: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const audioData = useAudioData(staticFile('ses/film.m4a'));
  const bars = audioData
    ? getWaveformPortion({
        audioData,
        startTimeInSeconds: frame / fps,
        durationInSeconds: 0.5,
        numberOfSamples: 48,
        outputRange: 'zero-to-one',
        normalize: true,
      })
    : Array.from({length: 48}, (_, i) => ({index: i, amplitude: (noise2D('wave', i, frame * 0.02) + 1) * 0.25}));
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 4, height: 42, opacity: 0.72}}>
      {bars.map((bar) => (
        <div
          key={bar.index}
          style={{
            width: 4,
            height: 4 + Math.min(1, Math.abs(bar.amplitude)) * 30,
            borderRadius: 4,
            background: bar.index % 7 === 0 ? COLORS.gold : COLORS.cyan,
          }}
        />
      ))}
    </div>
  );
};
