import React from 'react';
import {TransitionSeries, springTiming} from '@remotion/transitions';
import {slide} from '@remotion/transitions/slide';
import {crossZoom} from '@remotion/transitions/cross-zoom';
import {zoomBlur} from '@remotion/transitions/zoom-blur';
import {crosswarp} from '@remotion/transitions/crosswarp';
import {BlindCardsScene, HookScene, PromptScene} from './scenes/SampleScenes';
import {NeonIntro} from './scenes/NeonIntro';

const timing = springTiming({durationInFrames: 12, config: {damping: 200}});

export const TimelineDebugThree: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence durationInFrames={90}><NeonIntro /></TransitionSeries.Sequence>
    <TransitionSeries.Transition timing={timing} presentation={slide({direction: 'from-right'})} />
    <TransitionSeries.Sequence durationInFrames={150}><HookScene /></TransitionSeries.Sequence>
    <TransitionSeries.Transition timing={timing} presentation={crossZoom({})} />
    <TransitionSeries.Sequence durationInFrames={270}><PromptScene /></TransitionSeries.Sequence>
    <TransitionSeries.Transition timing={timing} presentation={zoomBlur({})} />
    <TransitionSeries.Sequence durationInFrames={150}><BlindCardsScene /></TransitionSeries.Sequence>
  </TransitionSeries>
);

export const TimelineDebug: React.FC<{mode: 'slide' | 'crossZoom' | 'zoomBlur' | 'crosswarp'}> = ({mode}) => {
  const presentation: any = mode === 'slide' ? slide() : mode === 'crossZoom' ? crossZoom({}) : mode === 'zoomBlur' ? zoomBlur({}) : crosswarp({});
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={150}><HookScene /></TransitionSeries.Sequence>
      <TransitionSeries.Transition timing={timing} presentation={presentation} />
      <TransitionSeries.Sequence durationInFrames={270}><PromptScene /></TransitionSeries.Sequence>
      <TransitionSeries.Transition timing={timing} presentation={slide()} />
      <TransitionSeries.Sequence durationInFrames={150}><BlindCardsScene /></TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
