import React from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile} from 'remotion';
import {TransitionSeries, springTiming} from '@remotion/transitions';
import {slide} from '@remotion/transitions/slide';
import {crossZoom} from '@remotion/transitions/cross-zoom';
import {zoomBlur} from '@remotion/transitions/zoom-blur';
import {crosswarp} from '@remotion/transitions/crosswarp';
import {LightLeakOverlay} from './components/LightLeakOverlay';
import {FONT_FAMILY} from './fonts';
import {COLORS} from './theme';

// 948 - (4 × 12) = 900 kare. Overlay toplam süreyi kısaltmaz.
const SCENE_DURATIONS = [90, 150, 270, 150, 210, 78];
const TRANSITION_FRAMES = 12;
const timing = springTiming({durationInFrames: TRANSITION_FRAMES, config: {damping: 200}});

const SceneClip: React.FC<{src: string}> = ({src}) => (
  <OffthreadVideo
    src={staticFile(src)}
    muted
    style={{width: '100%', height: '100%', objectFit: 'cover'}}
  />
);

const Sfx: React.FC<{from: number; file: string; volume?: number; duration?: number}> = ({
  from,
  file,
  volume = 0.10,
  duration = 12,
}) => (
  <Sequence from={from} durationInFrames={duration}>
    <Audio src={staticFile(`sfx/${file}`)} volume={volume} />
  </Sequence>
);

export const PremiumSample: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.inkDeep, fontFamily: FONT_FAMILY}}>
      <TransitionSeries durationInFrames={900}>
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[0]}><SceneClip src="premium-clips/neon.mp4" /></TransitionSeries.Sequence>
        {/* Işık sızıntısı kesim sonrasına bindirilir; toplam süre ve anlatım korunur. */}
        <TransitionSeries.Overlay durationInFrames={24} offset={12}>
          <LightLeakOverlay duration={24} />
        </TransitionSeries.Overlay>
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[1]}><SceneClip src="premium-clips/hook.mp4" /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={timing} presentation={slide({direction: 'from-right'})} />
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[2]}><SceneClip src="premium-clips/prompt.mp4" /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={timing} presentation={crossZoom({strength: 0.35})} />
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[3]}><SceneClip src="premium-clips/blind.mp4" /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={timing} presentation={zoomBlur({rotation: 0.08})} />
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[4]}><SceneClip src="premium-clips/gallery.mp4" /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={timing} presentation={crosswarp({})} />
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS[5]}><SceneClip src="premium-clips/final.mp4" /></TransitionSeries.Sequence>
      </TransitionSeries>

      {/* Orijinal anlatım: kesilmez, hızlandırılmaz, yeniden seslendirilmez. */}
      <Sequence from={0} durationInFrames={900}>
        <Audio src={staticFile('ses/film.m4a')} />
      </Sequence>

      {/* Kendi üretimimiz kısa efektler; anlatımı bastırmamak için düşük volume. */}
      <Sfx from={78} file="chime.wav" volume={0.055} duration={10} />
      <Sfx from={228} file="whoosh.wav" volume={0.08} />
      <Sfx from={486} file="whoosh.wav" volume={0.08} />
      <Sfx from={624} file="whoosh.wav" volume={0.08} />
      <Sfx from={822} file="whoosh.wav" volume={0.08} />
      <Sfx from={24} file="click.wav" volume={0.045} duration={4} />
      <Sfx from={138} file="click.wav" volume={0.045} duration={4} />
      <Sfx from={288} file="click.wav" volume={0.045} duration={4} />
      <Sfx from={850} file="click.wav" volume={0.045} duration={4} />
    </AbsoluteFill>
  );
};
