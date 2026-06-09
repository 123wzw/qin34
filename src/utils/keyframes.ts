import type { Keyframe, ClipTransform, KeyframeProperty } from '@/types';

export function easeLinear(t: number): number {
  return t;
}

export function easeInQuad(t: number): number {
  return t * t;
}

export function easeOutQuad(t: number): number {
  return t * (2 - t);
}

export function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

export function getEasingFunction(easing?: string): (t: number) => number {
  switch (easing) {
    case 'ease-in':
      return easeInQuad;
    case 'ease-out':
      return easeOutQuad;
    case 'ease-in-out':
      return easeInOutQuad;
    default:
      return easeLinear;
  }
}

export function interpolateKeyframes(
  keyframes: Keyframe[],
  property: KeyframeProperty,
  time: number,
  clipStartTime: number,
  clipEndTime: number,
  defaultValue: number
): number {
  const propertyKeyframes = keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.time - b.time);

  if (propertyKeyframes.length === 0) {
    return defaultValue;
  }

  if (time <= propertyKeyframes[0].time) {
    return propertyKeyframes[0].value;
  }

  if (time >= propertyKeyframes[propertyKeyframes.length - 1].time) {
    return propertyKeyframes[propertyKeyframes.length - 1].value;
  }

  for (let i = 0; i < propertyKeyframes.length - 1; i++) {
    const k1 = propertyKeyframes[i];
    const k2 = propertyKeyframes[i + 1];

    if (time >= k1.time && time <= k2.time) {
      const progress = (time - k1.time) / (k2.time - k1.time);
      const easedProgress = getEasingFunction(k2.easing)(progress);
      return k1.value + (k2.value - k1.value) * easedProgress;
    }
  }

  return defaultValue;
}

export function computeClipTransform(
  keyframes: Keyframe[],
  clipId: string,
  time: number,
  baseTransform: ClipTransform
): ClipTransform {
  const clipKeyframes = keyframes.filter((k) => k.clipId === clipId);

  return {
    x: interpolateKeyframes(clipKeyframes, 'x', time, 0, 0, baseTransform.x),
    y: interpolateKeyframes(clipKeyframes, 'y', time, 0, 0, baseTransform.y),
    scale: interpolateKeyframes(clipKeyframes, 'scale', time, 0, 0, baseTransform.scale),
    rotation: interpolateKeyframes(clipKeyframes, 'rotation', time, 0, 0, baseTransform.rotation),
    opacity: interpolateKeyframes(clipKeyframes, 'opacity', time, 0, 0, baseTransform.opacity),
  };
}

export function snapToFrame(value: number, fps: number): number {
  return Math.round(value * fps) / fps;
}
