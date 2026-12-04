import { easeOut } from './map-view.js';

export const MOTION_MS = 450;

const prefersReduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? true;

// Moves a value from where it is now to a target over `duration`, with the site easing, calling paint(value, e) on every
// frame, with e the eased progress from 0 to 1. A new target mid-flight starts from the value on screen, so dragging never snaps. With reduced motion, or
// when told to, it jumps straight to the target. `lerp(a, b, e)` blends two values.
export const createMotion = (initial, paint, lerp, env = {}) => {
  const raf = env.raf ?? ((fn) => requestAnimationFrame(fn));
  const cancel = env.cancel ?? ((id) => cancelAnimationFrame(id));
  const now = env.now ?? (() => performance.now());
  const reduced = env.reduced ?? prefersReduced;
  const duration = env.duration ?? MOTION_MS;
  let value = initial;
  let from = initial;
  let target = initial;
  let start = 0;
  let frame = 0;

  const step = () => {
    frame = 0;
    const progress = Math.min(1, (now() - start) / duration);
    value = progress >= 1 ? target : lerp(from, target, easeOut(progress));
    paint(value, progress >= 1 ? 1 : easeOut(progress));
    if (progress < 1) frame = raf(step);
  };

  return {
    value: () => value,
    busy: () => frame !== 0,
    reduced: () => reduced(),
    stop() {
      if (frame) cancel(frame);
      frame = 0;
    },
    goTo(next, instant = false) {
      if (frame) cancel(frame);
      frame = 0;
      target = next;
      if (instant || reduced()) {
        value = next;
        paint(value, 1);
        return;
      }
      from = value;
      start = now();
      frame = raf(step);
    },
  };
};
