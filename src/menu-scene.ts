import { drawStarShape, drawFrame, drawWheel, drawEngine, drawBalloon, drawPig, drawShadow, hash } from "./art";
import { WORLDS } from "./worlds";

export function drawMenuScene(
  ctx: CanvasRenderingContext2D, w: number, h: number, time: number, reduced: boolean,
  world: keyof typeof WORLDS,
) {
  const palette = WORLDS[world];
  const compact = w <= 740 && h > 560;
  const t = reduced ? 0 : time;
  const cartX = w * (compact ? 0.5 : 0.26);
  const ground = compact ? Math.max(245, h * 0.39) : h * 0.77;
  const size = compact ? Math.min(w * 0.137, ground * 0.151) : Math.min(w * 0.105, h * (h <= 560 ? 0.115 : 0.13));
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.68, palette.skyMid);
  sky.addColorStop(1, palette.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const disk = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  const sunX = w * (compact ? 0.89 : 0.455);
  const sunY = ground * 0.36;
  for (const radius of [1.56, 1.27]) disk(sunX, sunY, size * 0.53 * radius, "#fff7be38");
  disk(sunX, sunY, size * 0.53, palette.sun);
  for (let i = 0; i < 9; i++) {
    const x = ((hash(i * 14) * (w + size * 4) + t * (5 + i)) % (w + size * 4)) - size * 2;
    const y = (0.09 + hash(i + 3) * 0.53) * ground;
    const r = size * (0.21 + hash(i + 0.4) * 0.25);
    ctx.fillStyle = palette.haze;
    ctx.beginPath();
    ctx.roundRect(x - 1.6 * r, y, 3.3 * r, r * 0.65, r * 0.32);
    ctx.moveTo(x + r * 0.66, y);
    ctx.arc(x - r * 0.1, y, r * 0.76, Math.PI, 2 * Math.PI);
    ctx.arc(x + r * 0.75, y + r * 0.05, r * 0.45, Math.PI, 2 * Math.PI);
    ctx.fill();
  }

  // The foreground crest and axle share a slope so the wheels meet the turf.
  const slope = -0.09;
  const ridge = (x: number) => ground + size * 0.35 * Math.sin((x - cartX) / size * slope / 0.35);
  for (const [i, color] of [palette.hillsFar, palette.hillsNear, palette.grassDark].entries()) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 12; x += 8) {
      const u = (x - cartX) / size;
      ctx.lineTo(x, ground - size * (1.42 - i * 0.54 + Math.sin(u * 1.3 + i * 2) * 0.33 + Math.cos(u * 0.65) * 0.23));
    }
    ctx.lineTo(w + 10, h);
    ctx.fill();
  }
  if (world === "earth" || world === "heaven") {
    for (let i = 0; i < w / size * 2; i++) {
      const x = (i + hash(i * 0.4)) * size * 0.52;
      if (Math.abs(x - cartX) < size * 1.8) continue;
      const y = ridge(x) - size * (0.45 + hash(i * 4.5) * 0.7);
      const r = size * (0.18 + hash(i * 7) * 0.25);
      ctx.fillStyle = palette.groundDeep;
      ctx.fillRect(x - r * 0.12, y, r * 0.24, size * 1.5);
      disk(x, y, r, palette.grass);
      disk(x - r * 0.55, y + r * 0.38, r * 0.68, palette.grass);
      disk(x + r * 0.6, y + r * 0.33, r * 0.7, palette.grass);
      disk(x - r * 0.23, y - r * 0.43, r * 0.3, "#ffffff38");
    }
  }
  const track = (offset: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(-5, h);
    for (let x = -5; x <= w + 10; x += 6) ctx.lineTo(x, ridge(x) + size * offset);
    ctx.lineTo(w + 5, h);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  track(0, palette.grass);
  track(0.06, "#ffffff48");
  track(0.12, palette.grass);
  track(0.28, palette.grassDark);
  track(0.37, palette.ground);
  for (let i = 0; i < 110; i++) {
    const x = w * hash(i);
    const y = ridge(x) + size * (0.45 + hash(i * 3.4) * 2.5);
    disk(x, y, size * (0.02 + hash(i * 1.7) * 0.07), i % 3 ? "#44221026" : "#ffeda838");
  }
  ctx.save();
  ctx.translate(cartX, ground);
  ctx.rotate(slope);
  drawShadow(ctx, 0, size * 0.02, size * 1.6, 0.21);
  ctx.translate(0, -size * 1.04);
  for (const i of [-1, 1]) drawWheel(ctx, i * size, 0.59 * size, size, -0.24);
  ctx.translate(0, size * Math.sin(t * 2) * 0.014);
  for (const i of [-1, 0, 1]) drawFrame(ctx, i * size, 0, size);
  drawEngine(ctx, size, 0, size * 0.55, "medium");
  drawBalloon(ctx, -size, -size * 0.84, size * (compact || h <= 560 ? 0.93 : 1.1), t);
  drawPig(ctx, 0, -size * 0.41, size * 1.48, {
    blink: Math.sin(t * 1.7) > 0.985, goggles: true, bounce: Math.sin(t * 2),
  });
  for (const [x, y, r] of [[1.31, -1.53, 0.24], [1.87, -1.08, 0.14], [-1.7, -1.08, 0.13]]) {
    drawStarShape(ctx, x * size, (y + 0.04 * Math.sin(t * 2 + x)) * size, r * size, x * 0.26, true);
  }
  ctx.restore();
}
