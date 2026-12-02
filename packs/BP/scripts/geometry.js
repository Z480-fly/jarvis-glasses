// Pure math helpers: no @minecraft imports, so they can be unit-tested in Node.

/** Points evenly spaced on a horizontal circle around `center`. */
export function ringPoints(center, radius, count, phase = 0) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * Math.PI * 2;
    points.push({
      x: center.x + Math.cos(a) * radius,
      y: center.y,
      z: center.z + Math.sin(a) * radius,
    });
  }
  return points;
}

/** Points on a vertical line from `top` blocks above `base` down to `base`. */
export function columnPoints(base, top, step) {
  const points = [];
  for (let dy = top; dy >= 0; dy -= step) {
    points.push({ x: base.x, y: base.y + dy, z: base.z });
  }
  return points;
}

/** Targeting ring radius during charge-up: shrinks from `start` to `end` as progress goes 0 -> 1. */
export function chargeRadius(progress, start = 8, end = 0.5) {
  const p = Math.min(1, Math.max(0, progress));
  // Ease-in so the ring snaps closed at the end.
  return start + (end - start) * p * p;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Text bar like "▮▮▮▮▯▯▯▯" for a 0..1 progress value. */
export function progressBar(progress, width = 10) {
  const filled = Math.round(Math.min(1, Math.max(0, progress)) * width);
  return "▮".repeat(filled) + "▯".repeat(width - filled);
}

export function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

export function formatCoords(v) {
  return `${Math.floor(v.x)}, ${Math.floor(v.y)}, ${Math.floor(v.z)}`;
}
