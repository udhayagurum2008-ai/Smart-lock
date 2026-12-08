import { GRADLE_AND_MANIFEST_FILES } from './gradleFiles';
import { CORE_AND_SERVICE_FILES } from './coreFiles';
import { UI_CORE_FILES } from './uiFiles';
import { SCREEN_FILES } from './screenFiles';
import type { AndroidSourceFile } from './types';

export type { AndroidSourceFile, AndroidFileCategory } from './types';

export const ANDROID_PROJECT_FILES: AndroidSourceFile[] = [
  ...GRADLE_AND_MANIFEST_FILES,
  ...CORE_AND_SERVICE_FILES,
  ...UI_CORE_FILES,
  ...SCREEN_FILES,
];
