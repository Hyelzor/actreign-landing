import { ArrowLeft, ArrowRight, ArrowUpRight, createIcons, Pause, Play, Rotate3d } from 'lucide';
import { mountShield } from './model.js';

export function initPage(icons) {
  const model = document.querySelector('[data-model]');
  if (model) mountShield(model);
  createIcons({ icons: { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, Rotate3d, ...icons } });
}
