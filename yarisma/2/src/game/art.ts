// İznik çini panoları — tamamı kodla çizilir.
// sketch = true ise aynı desen, ham karo üzerindeki silik kömür taslağı olarak çizilir.

export const C = {
  cobalt: "#1d3f9c",
  deep: "#0f2466",
  turq: "#139c9f",
  aqua: "#7fd0c8",
  coral: "#cc3a28",
  emerald: "#23855a",
  white: "#f6f0e0",
  gold: "#f0b843",
  plum: "#6e3577",
  ink: "#0a1538",
};

type G = CanvasRenderingContext2D;

export class Pen {
  g: G;
  sketch: boolean;
  constructor(g: G, sketch: boolean) {
    this.g = g;
    this.sketch = sketch;
  }
  shape(path: Path2D, fill: string | null, stroke: string | null = C.ink, w = 3) {
    const g = this.g;
    if (this.sketch) {
      g.strokeStyle = "rgba(96,70,52,0.34)";
      g.lineWidth = 1.6;
      g.stroke(path);
      return;
    }
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = w;
      g.stroke(path);
    }
  }
  line(path: Path2D, color: string, w: number) {
    const g = this.g;
    g.strokeStyle = this.sketch ? "rgba(96,70,52,0.3)" : color;
    g.lineWidth = this.sketch ? 1.6 : w;
    g.stroke(path);
  }
}

const P = () => new Path2D();
const circle = (x: number, y: number, r: number) => {
  const p = P();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
};
const ellipse = (x: number, y: number, rx: number, ry: number, a = 0) => {
  const p = P();
  p.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
  return p;
};
const curve = (pts: number[]) => {
  // [x0,y0, c1x,c1y,c2x,c2y,x,y, ...]
  const p = P();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 6) p.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]);
  return p;
};

function tr(pen: Pen, x: number, y: number, a: number, s: number, fn: () => void) {
  const g = pen.g;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(s, s);
  fn();
  g.restore();
}

function tulip(pen: Pen, x: number, y: number, s: number, a = 0, color = C.coral) {
  tr(pen, x, y, a, s, () => {
    pen.shape(curve([0, 60, -48, 50, -52, -10, -40, -70, -26, -50, -14, -36, -8, -20, -8, 10, -4, 40, 0, 60]), color);
    pen.shape(curve([0, 60, 48, 50, 52, -10, 40, -70, 26, -50, 14, -36, 8, -20, 8, 10, 4, 40, 0, 60]), color);
    pen.shape(curve([0, 60, -30, 20, -22, -50, 0, -92, 22, -50, 30, 20, 0, 60]), color);
    pen.line(curve([0, 48, -6, 10, -4, -30, 0, -66]), C.white, 4);
    pen.shape(ellipse(0, 62, 20, 9), C.emerald);
  });
}

function carnation(pen: Pen, x: number, y: number, s: number, a = 0, color = C.coral) {
  tr(pen, x, y, a, s, () => {
    const p = P();
    p.moveTo(0, 30);
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const an = Math.PI * (1.08 + (i / n) * 0.84);
      const r = i % 2 ? 66 : 88;
      p.lineTo(Math.cos(an) * r, 30 + Math.sin(an) * r);
    }
    p.closePath();
    pen.shape(p, color);
    for (let i = -2; i <= 2; i++) pen.line(curve([0, 24, i * 6, 0, i * 14, -16, i * 20, -38]), C.white, 3.5);
    pen.shape(curve([-22, 24, -26, 52, -10, 62, 0, 62, 10, 62, 26, 52, 22, 24, 8, 36, -8, 36, -22, 24]), C.emerald);
  });
}

function rosette(pen: Pen, x: number, y: number, r: number, petal: string, core: string, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pen.shape(circle(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.45), petal, C.ink, 2);
  }
  pen.shape(circle(x, y, r * 0.42), core, C.ink, 2);
  pen.shape(circle(x, y, r * 0.14), C.gold, null);
}

// "saz" yaprağı
function leaf(pen: Pen, x: number, y: number, a: number, len: number, w: number, color = C.emerald) {
  tr(pen, x, y, a, 1, () => {
    pen.shape(curve([0, 0, len * 0.2, -w, len * 0.7, -w * 0.9, len, w * 0.25, len * 0.65, w * 0.15, len * 0.3, w * 0.8, 0, 0]), color);
    pen.line(curve([4, 0, len * 0.3, -w * 0.25, len * 0.7, -w * 0.3, len * 0.93, w * 0.18]), C.aqua, 3);
  });
}

function stem(pen: Pen, pts: number[], w = 9) {
  const p = curve(pts);
  pen.line(p, C.ink, w + 4);
  if (!pen.sketch) pen.line(p, C.emerald, w);
}

function ground(pen: Pen, W: number, H: number, base: string, dot: string) {
  if (pen.sketch) return;
  const g = pen.g;
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  g.fillStyle = dot;
  for (let y = 20; y < H; y += 42)
    for (let x = 20 + ((y / 42) % 2 | 0) * 21; x < W; x += 42) {
      g.beginPath();
      g.arc(x, y, 2.6, 0, 7);
      g.fill();
    }
}

function cloudBand(pen: Pen, x: number, y: number, s: number, color: string) {
  tr(pen, x, y, 0, s, () => {
    const p = curve([-90, 0, -60, -34, -28, 14, 0, -12, 28, -38, 54, 18, 92, -6, 60, 34, 30, -6, 0, 18, -30, 40, -62, -2, -90, 0]);
    pen.shape(p, color, C.ink, 2.5);
  });
}

function waves(pen: Pen, W: number, y0: number, H: number, a: string, b: string) {
  const r = 46;
  let row = 0;
  for (let y = y0; y < H + r; y += r * 0.62, row++) {
    for (let x = (row % 2) * r; x < W + r; x += r * 2) {
      const p = P();
      p.arc(x, y, r, Math.PI, 0);
      p.closePath();
      pen.shape(p, row % 2 ? a : b, C.white, 4);
      const q = P();
      q.arc(x, y, r * 0.55, Math.PI, 0);
      pen.line(q, C.white, 3);
    }
  }
}

function fish(pen: Pen, x: number, y: number, a: number, s: number, body: string, fin: string) {
  tr(pen, x, y, a, s, () => {
    pen.shape(curve([-150, 0, -200, -30, -230, -90, -250, -80, -225, -30, -215, -10, -205, 0, -215, 10, -225, 30, -250, 80, -230, 90, -200, 30, -150, 0]), fin);
    pen.shape(curve([-30, -70, -20, -130, 40, -140, 90, -120, 60, -105, 50, -90, 50, -72, 20, -72, -10, -70, -30, -70]), fin);
    pen.shape(curve([-160, 0, -90, -100, 90, -110, 180, 0, 90, 100, -90, 90, -160, 0]), body);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4 - (r % 2); c++) {
        const p = P();
        p.arc(-80 + c * 42 + (r % 2) * 21, -36 + r * 24, 21, -Math.PI / 2, Math.PI / 2);
        pen.line(p, C.white, 3.5);
      }
    pen.line(curve([86, -66, 62, -30, 62, 30, 86, 66]), C.ink, 4);
    pen.shape(circle(122, -20, 18), C.white);
    pen.shape(circle(126, -20, 8), C.ink, null);
    pen.line(curve([178, 6, 160, 14, 146, 16, 136, 12]), C.ink, 4);
  });
}

// ------------------------------------------------------------------ panolar

function laleBahcesi(pen: Pen, W: number, H: number) {
  ground(pen, W, H, C.white, "#d7cdb4");
  const cx = W / 2;
  cloudBand(pen, 200, 110, 1.3, C.aqua);
  cloudBand(pen, W - 220, 130, 1.3, C.aqua);
  cloudBand(pen, cx + 250, 70, 0.8, C.coral);
  cloudBand(pen, cx - 260, 75, 0.8, C.coral);
  const base = H - 90;
  stem(pen, [cx, base, cx - 10, 700, cx + 10, 520, cx, 330]);
  stem(pen, [cx - 30, base, cx - 120, 720, cx - 320, 640, cx - 300, 430]);
  stem(pen, [cx + 30, base, cx + 120, 720, cx + 320, 640, cx + 300, 430]);
  stem(pen, [cx - 60, base, cx - 250, 850, cx - 500, 800, cx - 540, 560]);
  stem(pen, [cx + 60, base, cx + 250, 850, cx + 500, 800, cx + 540, 560]);
  leaf(pen, cx - 30, base, -2.05, 440, 80);
  leaf(pen, cx + 30, base, -1.1, 440, 80);
  leaf(pen, cx - 80, base + 10, -2.75, 520, 70, C.turq);
  leaf(pen, cx + 80, base + 10, -0.38, 520, 70, C.turq);
  tulip(pen, cx, 260, 2.1);
  tulip(pen, cx - 300, 360, 1.55, -0.18, C.cobalt);
  tulip(pen, cx + 300, 360, 1.55, 0.18, C.cobalt);
  carnation(pen, cx - 545, 520, 1.3, -0.3);
  carnation(pen, cx + 545, 520, 1.3, 0.3);
  rosette(pen, cx - 150, 470, 52, C.turq, C.coral);
  rosette(pen, cx + 150, 470, 52, C.turq, C.coral);
  rosette(pen, 110, 330, 46, C.cobalt, C.white, 8);
  rosette(pen, W - 110, 330, 46, C.cobalt, C.white, 8);
  const vase = curve([cx - 130, base - 20, cx - 70, base - 30, cx + 70, base - 30, cx + 130, base - 20, cx + 90, base + 20, cx + 80, H, cx + 110, H + 6, cx + 40, H, cx - 40, H, cx - 110, H + 6, cx - 80, H, cx - 90, base + 20, cx - 130, base - 20]);
  pen.shape(vase, C.cobalt);
  rosette(pen, cx, base + 34, 36, C.white, C.coral);
}

function ikiBalik(pen: Pen, W: number, H: number) {
  ground(pen, W, H, C.cobalt, "#4565c0");
  const cx = W / 2,
    cy = H / 2;
  for (let i = 3; i >= 1; i--) pen.shape(circle(cx, cy, 130 * i + 40), i % 2 ? C.turq : C.deep, C.white, 5);
  pen.shape(circle(cx, cy, 110), C.white);
  rosette(pen, cx, cy, 100, C.coral, C.cobalt, 10);
  fish(pen, cx + 40, cy - 255, 0.08, 1.25, C.coral, C.gold);
  fish(pen, cx - 40, cy + 255, Math.PI + 0.08, 1.25, C.emerald, C.aqua);
  for (const [x, y, a] of [
    [150, 170, 0.5],
    [W - 150, H - 170, 3.64],
    [W - 150, 170, 2.6],
    [150, H - 170, -0.5],
  ]) {
    leaf(pen, x, y, a, 250, 56);
    leaf(pen, x, y, a + 1.2, 170, 40, C.aqua);
    carnation(pen, x, y, 1.05, a - Math.PI / 2 + 0.4);
  }
  for (let i = 0; i < 9; i++) {
    const x = 90 + (i % 3) * 70;
    const y = cy - 80 + Math.floor(i / 3) * 80;
    pen.shape(circle(x, y, 10 + (i % 4) * 4), C.aqua, C.white, 3);
    pen.shape(circle(W - x, y, 10 + ((i + 2) % 4) * 4), C.aqua, C.white, 3);
  }
}

function kalyon(pen: Pen, W: number, H: number) {
  ground(pen, W, H, C.white, "#cfe0d8");
  const cx = W / 2;
  cloudBand(pen, 190, 140, 1.5, C.turq);
  cloudBand(pen, W - 200, 210, 1.4, C.turq);
  cloudBand(pen, W - 330, 80, 0.9, C.cobalt);
  rosette(pen, 180, 420, 70, C.coral, C.cobalt, 12);
  waves(pen, W, H - 170, H, C.cobalt, C.turq);
  // direkler
  const mast = (x: number, top: number) => {
    const p = P();
    p.rect(x - 8, top, 16, 700 - top);
    pen.shape(p, "#7a3f26");
    const f = curve([x, top, x + 40, top - 20, x + 70, top + 14, x + 110, top - 4, x + 70, top + 40, x + 40, top + 16, x, top + 38]);
    pen.shape(f, C.coral);
  };
  mast(cx - 290, 180);
  mast(cx, 60);
  mast(cx + 290, 190);
  const sail = (x: number, y: number, w: number, h: number) => {
    const p = curve([x - w / 2, y, x - w / 6, y + 18, x + w / 6, y + 18, x + w / 2, y, x + w * 0.68, y + h * 0.3, x + w * 0.68, y + h * 0.7, x + w / 2, y + h, x + w / 6, y + h - 26, x - w / 6, y + h - 26, x - w / 2, y + h, x - w * 0.32, y + h * 0.7, x - w * 0.32, y + h * 0.3, x - w / 2, y]);
    pen.shape(p, C.white, C.ink, 4);
    const g = pen.g;
    g.save();
    g.clip(p);
    for (let i = -3; i <= 3; i += 2) {
      const s = P();
      s.rect(x + (i * w) / 7, y - 20, w / 7, h + 40);
      pen.shape(s, C.coral, null);
    }
    g.restore();
    pen.shape(p, null, C.ink, 4);
    rosette(pen, x + w * 0.1, y + h * 0.45, Math.min(w, h) * 0.17, C.turq, C.cobalt, 8);
  };
  sail(cx - 290, 240, 210, 180);
  sail(cx - 290, 450, 230, 180);
  sail(cx, 130, 250, 200);
  sail(cx, 370, 300, 250);
  sail(cx + 290, 250, 200, 170);
  sail(cx + 290, 450, 220, 180);
  const hull = curve([cx - 560, 600, cx - 440, 700, cx - 300, 680, cx, 676, cx + 250, 672, cx + 420, 650, cx + 560, 540, cx + 540, 700, cx + 470, 800, cx + 360, 860, cx + 100, 880, cx - 100, 880, cx - 340, 860, cx - 480, 800, cx - 560, 600]);
  pen.shape(hull, C.emerald, C.ink, 5);
  pen.line(curve([cx - 514, 700, cx - 300, 750, cx + 300, 750, cx + 528, 660]), C.gold, 16);
  for (let i = -5; i <= 5; i++) rosette(pen, cx + i * 76, 800 - Math.abs(i) * 3, 22, C.white, C.coral);
  waves(pen, W, H - 70, H, C.deep, C.cobalt);
  fish(pen, 190, 720, -0.6, 0.55, C.coral, C.gold);
  fish(pen, W - 180, 700, Math.PI + 0.6, 0.55, C.turq, C.aqua);
}

function tavus(pen: Pen, W: number, H: number) {
  ground(pen, W, H, C.deep, "#2d4a9e");
  const cx = W / 2,
    by = 720;
  const feather = (a: number, len: number, col: string, s: number) => {
    const x = cx + Math.cos(a) * len * 1.35;
    const y = by + Math.sin(a) * len;
    stem(pen, [cx, by, cx + (x - cx) * 0.3, by + (y - by) * 0.4, cx + (x - cx) * 0.7, by + (y - by) * 0.8, x, y], 4);
    tr(pen, x, y, Math.atan2(y - by, x - cx), s, () => {
      pen.shape(curve([-90, 0, -40, -64, 50, -60, 66, 0, 50, 60, -40, 64, -90, 0]), col, C.white, 3.5);
      pen.shape(ellipse(12, 0, 34, 30), C.gold);
      pen.shape(ellipse(16, 0, 22, 21), C.cobalt);
      pen.shape(circle(20, 0, 10), C.ink, null);
    });
  };
  for (let i = 0; i <= 10; i++) feather(Math.PI * (1.045 + (i / 10) * 0.91), 565, i % 2 ? C.turq : C.emerald, 1.05);
  for (let i = 0; i < 9; i++) feather(Math.PI * (1.06 + (i / 8) * 0.88), 375, i % 2 ? C.emerald : C.turq, 0.85);
  for (let i = 0; i < 6; i++) feather(Math.PI * (1.12 + (i / 5) * 0.76), 215, C.coral, 0.62);
  // gövde
  pen.shape(curve([cx - 40, by + 140, cx - 40, by + 180, cx - 70, by + 200, cx - 100, by + 205, cx - 50, by + 210, cx - 20, by + 200, cx - 20, by + 140]), C.gold);
  pen.shape(curve([cx + 40, by + 140, cx + 40, by + 180, cx + 70, by + 200, cx + 100, by + 205, cx + 50, by + 210, cx + 20, by + 200, cx + 20, by + 140]), C.gold);
  pen.shape(curve([cx, by - 210, cx - 90, by - 210, cx - 30, by - 90, cx - 90, by - 20, cx - 170, by + 80, cx - 90, by + 170, cx, by + 170, cx + 100, by + 170, cx + 160, by + 70, cx + 80, by - 30, cx + 20, by - 110, cx + 70, by - 200, cx, by - 210]), C.cobalt, C.white, 6);
  pen.shape(curve([cx - 70, by + 20, cx - 40, by - 20, cx + 60, by + 20, cx + 90, by + 110, cx + 20, by + 130, cx - 80, by + 100, cx - 70, by + 20]), C.turq);
  for (let i = 0; i < 3; i++) pen.line(curve([cx - 48, by + 36 + i * 26, cx - 10, by + 40 + i * 26, cx + 30, by + 62 + i * 22, cx + 62, by + 100 + i * 8]), C.white, 4);
  pen.shape(curve([cx - 40, by - 180, cx - 70, by - 176, cx - 90, by - 160, cx - 104, by - 146, cx - 70, by - 150, cx - 50, by - 152, cx - 38, by - 150]), C.gold);
  pen.shape(circle(cx - 12, by - 176, 12), C.white);
  pen.shape(circle(cx - 14, by - 176, 6), C.ink, null);
  for (let i = -1; i <= 1; i++) {
    stem(pen, [cx + i * 4, by - 208, cx + i * 14, by - 230, cx + i * 24, by - 240, cx + i * 36, by - 258], 3);
    pen.shape(circle(cx + i * 38, by - 262, 11), C.coral);
  }
  carnation(pen, 130, H - 120, 1.25, -0.2);
  carnation(pen, W - 130, H - 120, 1.25, 0.2);
  leaf(pen, 40, H - 20, -0.3, 420, 70);
  leaf(pen, W - 40, H - 20, Math.PI + 0.3, 420, 70);
  tulip(pen, 330, H - 130, 0.9, 0.2);
  tulip(pen, W - 330, H - 130, 0.9, -0.2);
}

function sahmaran(pen: Pen, W: number, H: number) {
  ground(pen, W, H, C.turq, "#5cc2bd");
  const cx = W / 2,
    cy = H / 2;
  pen.shape(circle(cx, cy, 455), C.deep, C.white, 8);
  pen.shape(circle(cx, cy, 410), C.white);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    tulip(pen, cx + Math.cos(a) * 358, cy + Math.sin(a) * 358, 0.42, a + Math.PI / 2, i % 2 ? C.cobalt : C.coral);
  }
  // kıvrılmış yılan gövdesi
  const body = curve([cx, cy - 20, cx + 40, cy + 120, cx + 290, cy + 80, cx + 250, cy + 200, cx + 200, cy + 340, cx - 250, cy + 330, cx - 260, cy + 180, cx - 270, cy + 40, cx - 60, cy + 90, cx, cy + 190, cx + 40, cy + 260, cx + 180, cy + 230, cx + 150, cy + 170]);
  pen.line(body, C.ink, 92);
  if (!pen.sketch) {
    pen.line(body, C.emerald, 80);
    pen.g.setLineDash([4, 34]);
    pen.line(body, C.gold, 66);
    pen.g.setLineDash([]);
    pen.line(body, C.emerald, 40);
    pen.g.setLineDash([2, 22]);
    pen.line(body, C.aqua, 18);
    pen.g.setLineDash([]);
  }
  // saçlar
  for (const s of [-1, 1]) pen.shape(curve([cx, cy - 250, cx + s * 130, cy - 260, cx + s * 90, cy - 100, cx + s * 180, cy - 30, cx + s * 80, cy - 40, cx + s * 40, cy - 70, cx, cy - 80]), C.ink);
  pen.shape(curve([cx - 58, cy - 40, cx - 60, cy - 10, cx + 60, cy - 10, cx + 58, cy - 40, cx + 30, cy - 90, cx - 30, cy - 90, cx - 58, cy - 40]), C.coral);
  pen.shape(ellipse(cx, cy - 165, 82, 98), "#f7d9b4");
  for (const s of [-1, 1]) {
    pen.shape(curve([cx + s * 14, cy - 180, cx + s * 30, cy - 196, cx + s * 52, cy - 192, cx + s * 62, cy - 180, cx + s * 48, cy - 170, cx + s * 28, cy - 170, cx + s * 14, cy - 180]), C.white);
    pen.shape(circle(cx + s * 36, cy - 181, 8), C.ink, null);
    pen.line(curve([cx + s * 10, cy - 204, cx + s * 26, cy - 220, cx + s * 50, cy - 218, cx + s * 66, cy - 202]), C.ink, 5);
    pen.shape(circle(cx + s * 52, cy - 140, 13), "#eea08a", null);
    rosette(pen, cx + s * 92, cy - 112, 20, C.gold, C.coral);
  }
  pen.line(curve([cx, cy - 178, cx - 2, cy - 158, cx - 8, cy - 140, cx + 4, cy - 138]), C.ink, 3);
  pen.shape(curve([cx - 24, cy - 112, cx - 8, cy - 124, cx + 8, cy - 124, cx + 24, cy - 112, cx + 8, cy - 98, cx - 8, cy - 98, cx - 24, cy - 112]), C.coral);
  const crown = P();
  crown.moveTo(cx - 90, cy - 232);
  crown.lineTo(cx - 112, cy - 340);
  crown.lineTo(cx - 52, cy - 290);
  crown.lineTo(cx, cy - 370);
  crown.lineTo(cx + 52, cy - 290);
  crown.lineTo(cx + 112, cy - 340);
  crown.lineTo(cx + 90, cy - 232);
  crown.quadraticCurveTo(cx, cy - 270, cx - 90, cy - 232);
  pen.shape(crown, C.gold, C.ink, 4);
  for (const [x, y] of [[0, -286], [-52, -262], [52, -262]]) pen.shape(circle(cx + x, cy + y, 13), C.coral);
  for (const [x, y, a] of [[95, 100, 0.3], [W - 95, 100, 2.84], [95, H - 100, -0.3], [W - 95, H - 100, -2.84]]) {
    leaf(pen, x, y, a, 230, 50);
    carnation(pen, x, y, 1, x < cx ? (y < cy ? 2.4 : 0.7) : y < cy ? -2.4 : -0.7);
  }
}

export const PANOS = [
  { name: "Lale Bahçesi", draw: laleBahcesi },
  { name: "İki Balık", draw: ikiBalik },
  { name: "Kalyon", draw: kalyon },
  { name: "Tavus Kuşu", draw: tavus },
  { name: "Şahmaran", draw: sahmaran },
];
