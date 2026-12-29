import { C } from "./art";

type G = CanvasRenderingContext2D;
export type Pt = { x: number; y: number };

/** Hücre merkezlerinden geçen köşeleri yuvarlatılmış yolu eşit aralıklı noktalara böler. */
export function samplePath(pts: Pt[], radius: number, spacing: number): Pt[] {
  if (pts.length < 2) return pts.slice();
  const dense: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1];
    const l1 = Math.hypot(a.x - b.x, a.y - b.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const r1 = Math.min(radius, l1 / 2),
      r2 = Math.min(radius, l2 / 2);
    const p = l1 > 0.01 ? { x: b.x + ((a.x - b.x) / l1) * r1, y: b.y + ((a.y - b.y) / l1) * r1 } : b;
    const q = l2 > 0.01 ? { x: b.x + ((c.x - b.x) / l2) * r2, y: b.y + ((c.y - b.y) / l2) * r2 } : b;
    dense.push(p);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6,
        u = 1 - t;
      dense.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, y: u * u * p.y + 2 * u * t * b.y + t * t * q.y });
    }
  }
  dense.push(pts[pts.length - 1]);
  const out: Pt[] = [dense[0]];
  let carry = 0;
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1],
      b = dense[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let s = spacing - carry;
    while (s <= d) {
      out.push({ x: a.x + ((b.x - a.x) * s) / d, y: a.y + ((b.y - a.y) * s) / d });
      s += spacing;
    }
    carry = (carry + d) % spacing;
  }
  out.push(dense[dense.length - 1]);
  return out;
}

export function drawSnake(g: G, pts: Pt[], dir: Pt, cs: number, time: number, mouth: number) {
  const S = samplePath(pts, cs * 0.5, 5);
  const n = S.length;
  const width = (i: number) => {
    const fromTail = (n - 1 - i) * 5;
    return cs * (0.22 + 0.52 * Math.min(1, fromTail / (cs * 3.2)));
  };
  g.lineCap = "round";
  g.lineJoin = "round";
  const pass = (extra: number, color: string, dx = 0, dy = 0) => {
    g.strokeStyle = color;
    // eşit kalınlıktaki parçaları tek yolda birleştir (gölgede üst üste binme olmasın)
    let i = n - 1;
    while (i > 0) {
      const w = Math.round((width(i - 1) + extra) / 2) * 2;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(S[i].x + dx, S[i].y + dy);
      while (i > 0 && Math.round((width(i - 1) + extra) / 2) * 2 === w) {
        i--;
        g.lineTo(S[i].x + dx, S[i].y + dy);
      }
      g.stroke();
    }
  };
  // gölge
  g.save();
  g.globalAlpha = 0.28;
  pass(6, "#000", 7, 11);
  g.restore();
  pass(11, C.ink);
  pass(4, C.gold);
  pass(-5, "#0c5a55");

  // pullar: altın baklava ve turkuaz benekler
  for (let i = n - 4, k = 0; i > 4; i -= 4, k++) {
    const a = S[i - 1],
      b = S[i + 1];
    const ang = Math.atan2(a.y - b.y, a.x - b.x);
    const w = width(i);
    g.save();
    g.translate(S[i].x, S[i].y);
    g.rotate(ang);
    if (k % 2 === 0) {
      g.fillStyle = C.gold;
      g.beginPath();
      g.moveTo(w * 0.22, 0);
      g.lineTo(0, w * 0.21);
      g.lineTo(-w * 0.22, 0);
      g.lineTo(0, -w * 0.21);
      g.fill();
      g.fillStyle = C.coral;
      g.beginPath();
      g.arc(0, 0, w * 0.06, 0, 7);
      g.fill();
    } else {
      g.strokeStyle = C.aqua;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(-w * 0.2, 0, w * 0.34, -1, 1);
      g.stroke();
    }
    g.restore();
  }
  // üstte dolaşan sır parıltısı
  g.save();
  g.globalAlpha = 0.3;
  g.strokeStyle = "#dffff8";
  g.lineWidth = cs * 0.07;
  g.setLineDash([cs * 0.5, cs * 2.2]);
  g.lineDashOffset = -time * cs * 2;
  g.beginPath();
  S.forEach((p, i) => (i && i < n - 6 ? g.lineTo(p.x - 4, p.y - 7) : g.moveTo(p.x - 4, p.y - 7)));
  g.stroke();
  g.restore();

  drawHead(g, S[0], dir, cs, time, mouth);
}

function drawHead(g: G, p: Pt, dir: Pt, cs: number, time: number, mouth: number) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.atan2(dir.y, dir.x));
  const s = cs / 68;
  g.scale(s, s);
  // dil
  const flick = (time * 1.3) % 1;
  if (flick < 0.28) {
    const l = 20 * Math.sin((flick / 0.28) * Math.PI);
    g.strokeStyle = C.coral;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(32, 0);
    g.lineTo(36 + l, 0);
    g.lineTo(44 + l, -7);
    g.moveTo(36 + l, 0);
    g.lineTo(44 + l, 7);
    g.stroke();
  }
  const head = new Path2D();
  head.moveTo(40, 0);
  head.bezierCurveTo(40, -18, 14, -34, -8, -32);
  head.bezierCurveTo(-28, -30, -32, -12, -30, 0);
  head.bezierCurveTo(-32, 12, -28, 30, -8, 32);
  head.bezierCurveTo(14, 34, 40, 18, 40, 0);
  g.lineWidth = 9;
  g.strokeStyle = C.ink;
  g.stroke(head);
  g.fillStyle = "#137a6c";
  g.fill(head);
  g.lineWidth = 3;
  g.strokeStyle = C.gold;
  g.stroke(head);
  if (mouth > 0) {
    g.fillStyle = C.ink;
    g.beginPath();
    g.moveTo(40, 0);
    g.lineTo(18, -13 * mouth);
    g.lineTo(18, 13 * mouth);
    g.fill();
  }
  // taç
  g.fillStyle = C.gold;
  g.strokeStyle = C.ink;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-6, -22);
  g.lineTo(-32, -28);
  g.lineTo(-20, -11);
  g.lineTo(-38, 0);
  g.lineTo(-20, 11);
  g.lineTo(-32, 28);
  g.lineTo(-6, 22);
  g.quadraticCurveTo(4, 0, -6, -22);
  g.fill();
  g.stroke();
  g.fillStyle = C.coral;
  g.beginPath();
  g.arc(-11, 0, 6, 0, 7);
  g.fill();
  g.stroke();
  // gözler
  const blink = time % 3.7 < 0.12;
  for (const sy of [-1, 1]) {
    g.fillStyle = "#fff8e6";
    g.beginPath();
    g.ellipse(13, sy * 15, 10, blink ? 1.5 : 8, sy * 0.25, 0, 7);
    g.fill();
    g.stroke();
    if (!blink) {
      g.fillStyle = C.ink;
      g.beginPath();
      g.ellipse(16, sy * 14.5, 4.5, 6, 0, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(17.5, sy * 14.5 - 2.5, 1.8, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = C.ink;
  for (const sy of [-1, 1]) {
    g.beginPath();
    g.arc(32, sy * 6, 2, 0, 7);
    g.fill();
  }
  g.restore();
}

export function drawNar(g: G, x: number, y: number, cs: number, time: number, gold = false) {
  const bob = Math.sin(time * 4 + x) * 2.5;
  const r = cs * 0.31;
  g.save();
  g.fillStyle = "rgba(0,0,0,0.25)";
  g.beginPath();
  g.ellipse(x + 3, y + r + 4, r * 0.9, r * 0.3, 0, 0, 7);
  g.fill();
  g.translate(x, y + bob);
  // hale
  const halo = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.2);
  halo.addColorStop(0, gold ? "rgba(255,214,90,0.85)" : "rgba(255,120,90,0.45)");
  halo.addColorStop(1, "rgba(255,120,90,0)");
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, 0, r * 2.2, 0, 7);
  g.fill();
  g.rotate(Math.sin(time * 2 + y) * 0.12);
  g.lineWidth = 4;
  g.strokeStyle = C.ink;
  const body = g.createRadialGradient(-r * 0.4, -r * 0.3, 2, 0, 0, r * 1.2);
  body.addColorStop(0, gold ? "#fff3b0" : "#ff7a5c");
  body.addColorStop(0.55, gold ? "#f4bc34" : "#cc2f22");
  body.addColorStop(1, gold ? "#a86b0c" : "#7d1220");
  g.fillStyle = body;
  g.beginPath();
  g.arc(0, 2, r, 0, 7);
  g.stroke();
  g.fill();
  // taç ağzı
  g.beginPath();
  g.moveTo(-r * 0.32, -r * 0.8);
  g.lineTo(-r * 0.55, -r * 1.42);
  g.lineTo(-r * 0.18, -r * 1.14);
  g.lineTo(0, -r * 1.48);
  g.lineTo(r * 0.18, -r * 1.14);
  g.lineTo(r * 0.55, -r * 1.42);
  g.lineTo(r * 0.32, -r * 0.8);
  g.closePath();
  g.stroke();
  g.fill();
  // taneler
  g.fillStyle = gold ? "#fffbe0" : "#ffd0b8";
  for (const [dx, dy] of [[0.1, 0.25], [0.4, 0.05], [0.38, 0.45]]) {
    g.beginPath();
    g.arc(dx * r, dy * r, r * 0.11, 0, 7);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.beginPath();
  g.ellipse(-r * 0.42, -r * 0.25, r * 0.2, r * 0.32, 0.6, 0, 7);
  g.fill();
  g.restore();
}

export function drawScorpion(g: G, x: number, y: number, cs: number, ang: number, time: number) {
  g.save();
  g.translate(x, y);
  g.fillStyle = "rgba(0,0,0,0.22)";
  g.beginPath();
  g.ellipse(4, 8, cs * 0.34, cs * 0.28, 0, 0, 7);
  g.fill();
  g.rotate(ang);
  g.scale(cs / 68, cs / 68);
  g.lineCap = "round";
  g.lineJoin = "round";
  const col = "#2a0f2e";
  const hi = "#8d2f57";
  g.strokeStyle = col;
  g.lineWidth = 5;
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const w = Math.sin(time * 14 + i * 1.7 + s) * 4;
      g.beginPath();
      g.moveTo(8 - i * 7, s * 7);
      g.lineTo(14 - i * 10 + w, s * 20);
      g.lineTo(18 - i * 12 + w, s * 29);
      g.stroke();
    }
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(10, s * 8);
    g.quadraticCurveTo(18, s * 22, 25, s * 17);
    g.stroke();
    g.fillStyle = hi;
    g.lineWidth = 3;
    const open = 0.25 + Math.abs(Math.sin(time * 5)) * 0.35;
    g.beginPath();
    g.arc(29, s * 15, 8, open, Math.PI * 2 - open);
    g.lineTo(29, s * 15);
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = 5;
  }
  g.fillStyle = hi;
  g.lineWidth = 3;
  for (const [px, rx, ry] of [[8, 11, 10], [-5, 10, 12], [-16, 7, 8]]) {
    g.beginPath();
    g.ellipse(px, 0, rx, ry, 0, 0, 7);
    g.fill();
    g.stroke();
  }
  // kuyruk ve iğne
  const sw = Math.sin(time * 4) * 3;
  let i = 0;
  for (const [px, py] of [[-24, 0], [-30, -6], [-30, -15], [-23, -20]]) {
    g.beginPath();
    g.arc(px, py + sw * (i++ / 3), 5.5, 0, 7);
    g.fill();
    g.stroke();
  }
  g.fillStyle = C.gold;
  g.beginPath();
  g.moveTo(-19, -25 + sw);
  g.lineTo(-7, -17 + sw);
  g.lineTo(-20, -15 + sw);
  g.fill();
  g.fillStyle = "#ffe36b";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(13, s * 4, 2.6, 0, 7);
    g.fill();
  }
  g.restore();
}

export function drawPillar(g: G, x: number, y: number, cs: number) {
  const r = cs * 0.42;
  g.save();
  g.translate(x, y);
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.beginPath();
  g.ellipse(8, 10, r * 1.1, r, 0, 0, 7);
  g.fill();
  const oct = (rad: number, fill: string) => {
    g.fillStyle = fill;
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad - (cs * 0.42 - rad) * 0.5);
    }
    g.closePath();
    g.fill();
    g.stroke();
  };
  oct(r * 1.12, "#6d5a4e");
  oct(r * 0.86, "#a8917b");
  oct(r * 0.55, "#d9c6a8");
  g.fillStyle = C.gold;
  g.beginPath();
  g.arc(0, -r * 0.25, r * 0.18, 0, 7);
  g.fill();
  g.stroke();
  g.restore();
}
