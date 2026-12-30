// Pre-rendered radial glow sprites: cheap additive lighting at 60fps.
const cache = new Map<string, HTMLCanvasElement>();

export function glowSprite(
  inner: string,
  mid: string,
  coreStop = 0.12
): HTMLCanvasElement {
  const key = `${inner}|${mid}|${coreStop}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, inner);
    grad.addColorStop(coreStop, mid);
    grad.addColorStop(0.42, mid.replace(/[\d.]+\)$/, '0.22)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  cache.set(key, c);
  return c;
}

/** Draw a cached glow centered at (x, y) with diameter d. */
export function drawGlow(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  d: number,
  alpha = 1
): void {
  if (alpha <= 0.002 || d <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
  ctx.restore();
}
