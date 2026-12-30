import {Config} from '@remotion/cli/config';

Config.setBrowserExecutable('/tmp/chromium');
Config.setChromiumOpenGlRenderer('swangle');
Config.setConcurrency(1);
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
