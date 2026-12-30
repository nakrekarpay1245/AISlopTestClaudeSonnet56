import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/900.css';
import {getInfo} from '@remotion/google-fonts/Inter';

// Remotion'ın Google Fonts metadata'sı; ağ kısıtında yerel Fontsource dosyaları kullanılır.
export const FONT_FAMILY = getInfo().fontFamily;
export const fontReady = Promise.resolve();
