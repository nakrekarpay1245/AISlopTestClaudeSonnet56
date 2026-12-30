import React from 'react';
import {fitTextOnNLines} from '@remotion/layout-utils';
import {FONT_FAMILY} from '../fonts';

export const SafeText: React.FC<{
  text: string;
  maxWidth: number;
  maxLines?: number;
  maxFontSize?: number;
  fontWeight?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({text, maxWidth, maxLines = 3, maxFontSize = 72, fontWeight = 800, color = '#f4f8ff', style}) => {
  const fit = fitTextOnNLines({
    text,
    maxLines,
    maxBoxWidth: maxWidth,
    fontFamily: FONT_FAMILY,
    fontWeight,
    validateFontIsLoaded: false,
    maxFontSize,
  });
  return (
    <div
      style={{
        maxWidth,
        color,
        fontFamily: FONT_FAMILY,
        fontSize: fit.fontSize,
        fontWeight,
        lineHeight: 1.12,
        letterSpacing: '-0.035em',
        whiteSpace: 'pre-line',
        overflowWrap: 'anywhere',
        ...style,
      }}
    >
      {fit.lines.join('\n')}
    </div>
  );
};
