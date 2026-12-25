// src/frameworks/ginko/modifiers/index.ts
import type { Modifier } from '@core/modifier/modifier-types';
import { audioModifier } from './audio-modifier';
import { beforeAfterModifier } from './before-after-modifier';
import { calloutModifier } from './callout-modifier';
import { cardImageModifier } from './card-image-modifier';
import { cardModifier } from './card-modifier';
import { galleryModifier } from './gallery-modifier';
import { imageModifier } from './image-modifier';
import { layoutModifier } from './layout-modifier';
import { nuxtUIAccordionModifier } from './nuxtui-accordion';
import { nuxtUICalloutModifier } from './nuxtui-callout-modifier';
import { nuxtUICardModifier } from './nuxtui-card-modifier';
import { nuxtUIFieldModifier } from './nuxtui-field';
import { nuxtUIStepsModifier } from './nuxtui-steps-modifier';
import { nuxtUITabsModifier } from './nuxtui-tabs-modifier';
import { quizModifier } from './quiz-modifier';
import { snippetModifier } from './snippet-modifier';
import { stepsModifier } from './steps-modifier';
import { tabsModifier } from './tabs-modifier';
import { videoModifier } from './video-modifier';

export { audioModifier } from './audio-modifier';
export { beforeAfterModifier } from './before-after-modifier';
export { calloutModifier } from './callout-modifier';
export { layoutModifier } from './layout-modifier';
export { tabsModifier } from './tabs-modifier';
export { stepsModifier } from './steps-modifier';
export { snippetModifier } from './snippet-modifier';
export { quizModifier } from './quiz-modifier';
export { galleryModifier } from './gallery-modifier';
export { imageModifier } from './image-modifier';
export { videoModifier } from './video-modifier';
export { nuxtUIAccordionModifier } from './nuxtui-accordion';
export { nuxtUIFieldModifier } from './nuxtui-field';
export { nuxtUIStepsModifier } from './nuxtui-steps-modifier';
export { nuxtUITabsModifier } from './nuxtui-tabs-modifier';
export { nuxtUICalloutModifier } from './nuxtui-callout-modifier';
export { nuxtUICardModifier } from './nuxtui-card-modifier';
export const allGinkoModifiers: Modifier[] = [
  beforeAfterModifier,
  calloutModifier,
  layoutModifier,
  tabsModifier,
  stepsModifier,
  snippetModifier,
  quizModifier,
  galleryModifier,
  cardModifier,
  cardImageModifier,
  imageModifier,
  audioModifier,
  videoModifier,
  nuxtUIAccordionModifier,
  nuxtUIFieldModifier,
  nuxtUIStepsModifier,
  nuxtUITabsModifier,
  nuxtUICardModifier,
  nuxtUICalloutModifier
];
