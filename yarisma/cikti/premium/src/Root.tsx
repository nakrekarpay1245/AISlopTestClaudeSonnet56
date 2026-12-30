import React from 'react';
import {Composition} from 'remotion';
import {PremiumSample} from './PremiumSample';
import {NeonIntro} from './scenes/NeonIntro';
import {BlindCardsScene, FinalBlindScene, HookScene, PromptScene, SampleGalleryScene} from './scenes/SampleScenes';
import {TimelineDebug, TimelineDebugThree} from './TimelineDebug';

const review = (id: string, component: React.ComponentType, durationInFrames: number) => (
  <Composition id={id} component={component} durationInFrames={durationInFrames} fps={30} width={1280} height={720} />
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PremiumSample" component={PremiumSample} durationInFrames={900} fps={30} width={1280} height={720} />
    {review('ReviewNeon', NeonIntro, 90)}
    {review('ReviewHook', HookScene, 150)}
    {review('ReviewPrompt', PromptScene, 270)}
    {review('ReviewBlind', BlindCardsScene, 150)}
    {review('ReviewGallery', SampleGalleryScene, 210)}
    {review('ReviewFinalBlind', FinalBlindScene, 78)}
    <Composition id="Debug-Three" component={TimelineDebugThree} durationInFrames={624} fps={30} width={1280} height={720} />
    {(['slide', 'crossZoom', 'zoomBlur', 'crosswarp'] as const).map((mode) => (
      <Composition key={mode} id={`Debug-${mode}`} component={TimelineDebug} defaultProps={{mode}} durationInFrames={546} fps={30} width={1280} height={720} />
    ))}
  </>
);
