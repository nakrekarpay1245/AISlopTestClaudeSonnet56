import React, {useEffect, useRef} from 'react';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

// WebGL yerine 2D canvas: geçiş karelerinde GPU context kaybı riski yoktur.
export const LightLeakOverlay: React.FC<{duration: number}> = ({duration}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progress = interpolate(frame, [0, Math.max(1, duration - 1)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  useEffect(() => {
    const handle = delayRender('Light leak Canvas 2D');
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) {
      continueRender(handle);
      return;
    }

    context.clearRect(0, 0, width, height);
    const envelope = Math.sin(Math.PI * progress);
    context.globalCompositeOperation = 'lighter';

    // İki yumuşak, diyagonal ışık bandı; anlatım üzerinde yalnızca kısa süre görünür.
    const bands = [
      {offset: -0.65, alpha: 0.42, color: '255, 166, 65'},
      {offset: 0.18, alpha: 0.24, color: '255, 221, 145'},
    ];
    for (const [index, band] of bands.entries()) {
      context.save();
      context.globalAlpha = envelope * band.alpha;
      context.translate((progress - 0.5) * width * 0.9 + band.offset * width, 0);
      context.rotate(-0.16 + index * 0.08);
      const gradient = context.createLinearGradient(-width * 0.25, 0, width * 0.65, 0);
      gradient.addColorStop(0, `rgba(${band.color}, 0)`);
      gradient.addColorStop(0.38, `rgba(${band.color}, 0.08)`);
      gradient.addColorStop(0.52, `rgba(${band.color}, 0.8)`);
      gradient.addColorStop(0.68, `rgba(${band.color}, 0.12)`);
      gradient.addColorStop(1, `rgba(${band.color}, 0)`);
      context.fillStyle = gradient;
      context.fillRect(-width * 0.4, -height * 0.5, width * 1.5, height * 2);
      context.restore();
    }

    continueRender(handle);
  }, [frame, height, progress, width]);

  return (
    <AbsoluteFill style={{mixBlendMode: 'screen', pointerEvents: 'none'}}>
      <canvas ref={canvasRef} width={width} height={height} style={{width, height}} />
    </AbsoluteFill>
  );
};
