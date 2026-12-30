// Yılan oyunlarının ortak botu. Her bot<n>.js oyunun durumunu okuyan bir bağdaştırıcı (A) verir, bot tuşlara
// gerçek klavye olaylarıyla basar. Kenarda bilerek bekletilen "kayıp" anları senaryodan gelir.
//   A = { w, h, oku() → { evre: "bas"|"oyun"|"mola"|"son"|"diger", yilan, yon, kuyruk, yemler, skor, seviye, buyume }, duvar(x, y), basla, tekrar }
(() => {
  const I = __I, OK = { "0,-1": "ArrowUp", "0,1": "ArrowDown", "-1,0": "ArrowLeft", "1,0": "ArrowRight" }, HARF = { "0,-1": "KeyW", "0,1": "KeyS", "-1,0": "KeyA", "1,0": "KeyD" };
  const YON = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  const Y = { up: YON[3], down: YON[2], left: YON[1], right: YON[0], UP: YON[3], DOWN: YON[2], LEFT: YON[1], RIGHT: YON[0] };

  // Gövde ilerledikçe boşalır: i. parça, kuyruk (n - i + büyüme) adımda o hücreden çıkar.
  const harita = (A, s, yilan = s.yilan, buyume = s.buyume ?? 0) => {
    const m = new Int32Array(A.w * A.h);
    for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) if (A.duvar(x, y)) m[y * A.w + x] = 1e9;
    const n = yilan.length;
    yilan.forEach((c, i) => { if (c.x >= 0 && c.y >= 0 && c.x < A.w && c.y < A.h) { const k = c.y * A.w + c.x; m[k] = Math.max(m[k], n - i + buyume + (A.kuyrukSert ? 1 : 0)); } });
    return m;
  };
  const komsu = (A, x, y) => { x = A.sar ? (x + A.w) % A.w : x; y = A.sar ? (y + A.h) % A.h : y; return x < 0 || y < 0 || x >= A.w || y >= A.h ? -1 : y * A.w + x; };
  // En kısa yol; dönüşler hafif cezalı olduğundan yol insan gibi düz gider. ceza(k, adım) ile tehlikeli hücrelerden kaçar.
  const yol = (A, m, bas, yon, hedef, ceza) => {
    const N = A.w * A.h, d = new Float64Array(N * 4).fill(Infinity), ad = new Int32Array(N * 4), on = new Int32Array(N * 4).fill(-1), q = [];
    const it = (c, k) => { let i = q.length; q.push([c, k]); while (i) { const p = (i - 1) >> 1; if (q[p][0] <= q[i][0]) break; [q[p], q[i]] = [q[i], q[p]]; i = p; } };
    const cek = () => { const r = q[0], e = q.pop(); if (q.length) { q[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= q.length) break; if (c + 1 < q.length && q[c + 1][0] < q[c][0]) c++; if (q[i][0] <= q[c][0]) break; [q[c], q[i]] = [q[i], q[c]]; i = c; } } return r; };
    const b = (bas.y * A.w + bas.x) * 4 + YON.findIndex((v) => v.x === yon.x && v.y === yon.y);
    d[b] = 0; it(0, b);
    while (q.length) {
      const [c, k] = cek(); if (c > d[k]) continue;
      const h = k >> 2, yo = k & 3, x = h % A.w, y = (h / A.w) | 0;
      if (h === hedef && k !== b) { const r = []; for (let t = k; t !== b; t = on[t]) r.unshift(YON[t & 3]); return r; }
      for (let i = 0; i < 4; i++) {
        if (YON[i].x === -YON[yo].x && YON[i].y === -YON[yo].y) continue;
        const t = komsu(A, x + YON[i].x, y + YON[i].y), a = ad[k] + 1;
        if (t < 0 || m[t] > a) continue;
        const v = c + 1 + (i !== yo ? 0.35 : 0) + (ceza ? ceza(t, a) : 0), kk = t * 4 + i;
        if (v < d[kk] && v < 1e6) { d[kk] = v; ad[kk] = a; on[kk] = k; it(v, kk); }
      }
    }
    return null;
  };
  const alan = (A, m, k0) => { // k0'dan ulaşılan hücre sayısı (gövde boşalması hesaba katılarak)
    const g = new Uint8Array(A.w * A.h), q = [[k0, 1]]; g[k0] = 1; let n = 0;
    for (let i = 0; i < q.length; i++) { const [k, a] = q[i]; n++; const x = k % A.w, y = (k / A.w) | 0; for (const v of YON) { const t = komsu(A, x + v.x, y + v.y); if (t >= 0 && !g[t] && m[t] <= a + 1) { g[t] = 1; q.push([t, a + 1]); } } }
    return n;
  };
  const yuru = (A, yilan, adimlar, buyume) => { // yolu yürüdükten sonraki gövde
    let s = yilan.slice();
    for (const v of adimlar) { const b = s[0], k = komsu(A, b.x + v.x, b.y + v.y); s = [{ x: k % A.w, y: (k / A.w) | 0 }, ...s]; if (buyume > 0) buyume--; else s.pop(); }
    return s;
  };
  // Bir hamleden sonra kuyruğa ulaşılabiliyor mu? (ulaşan her zaman kurtulur)
  const kuyrukta = (A, m, yilan) => {
    const b = yilan[0], son = yilan.at(-1), h = son.y * A.w + son.x, g = new Uint8Array(A.w * A.h), q = [[b.y * A.w + b.x, 0]]; g[q[0][0]] = 1;
    for (let i = 0; i < q.length; i++) { const [k, a] = q[i], x = k % A.w, y = (k / A.w) | 0; for (const v of YON) { const t = komsu(A, x + v.x, y + v.y); if (t < 0) continue; if (t === h && a >= 1) return a + 1; if (!g[t] && m[t] <= a + 1) { g[t] = 1; q.push([t, a + 1]); } } }
    return 0;
  };
  const guvenli = (A, s, adimlar, ek) => {
    const son = yuru(A, s.yilan, adimlar, s.buyume ?? 0), m = harita(A, s, son, ek), b = son[0];
    return alan(A, m, b.y * A.w + b.x) > Math.min(son.length + ek + 6, 60) && kuyrukta(A, m, son) > 0;
  };
  const sec = (A, s, ceza) => {
    const m = harita(A, s), bas = s.yilan[0];
    const ye = s.yemler.map((f) => ({ f, r: yol(A, m, bas, s.yon, f.y * A.w + f.x, ceza) })).filter((o) => o.r && !(o.f.sure && o.r.length > o.f.sure)).sort((a, b) => a.r.length - (a.f.oncelik ?? 0) - (b.r.length - (b.f.oncelik ?? 0)));
    for (const o of ye) if (guvenli(A, s, o.r, A.artis ?? 1)) return o.r;
    // Güvenli yem yoksa kuyruğa ulaşabildiği en ferah ve en uzun yönde oyalanır.
    let en = null, enp = -Infinity;
    for (const v of YON) {
      if (v.x === -s.yon.x && v.y === -s.yon.y) continue;
      const k = komsu(A, bas.x + v.x, bas.y + v.y); if (k < 0 || m[k] > 1) continue;
      const y2 = yuru(A, s.yilan, [v], s.buyume ?? 0), m2 = harita(A, s, y2, 0), kt = kuyrukta(A, m2, y2);
      const p = (kt ? 5000 + Math.min(kt, 60) * 6 : 0) + Math.min(alan(A, m2, k), s.yilan.length * 2 + 30) * 10 + (v.x === s.yon.x && v.y === s.yon.y ? 8 : 0) - (ceza ? Math.min(20000, ceza(k, 1) * 100) : 0);
      if (p > enp) { enp = p; en = v; }
    }
    return en && [en];
  };
  window.__Y = { YON, Y, OK, HARF, harita, yol, alan, yuru, guvenli, kuyrukta, sec, komsu };

  // senaryo: { bas: başlangıçta bekleme, kayip: [sn...], bekle: bitiş ekranı süresi, mola: [sn...], son: videonun son kaybı }
  window.__yilanBot = (A, sen) => {
    window.__A = A;
    let sonAnahtar = "", kosu = 0, basildi = -9, evreT = 0, evre = "", kayipta = false, kay = [...sen.kayip], mola = [...(sen.mola ?? [])], molaT = 0;
    const ist = { enUzun: 0, enSkor: 0, enSeviye: 0, kayip: [], yemGovdede: 0, yemDuvarda: 0, yem: 0, ozel: 0 };
    let yemOnce = "";
    const tus = (v) => I.tap((kosu % 2 ? OK : HARF)[`${v.x},${v.y}`]);
    window.__status = () => { const s = A.oku(); return { evre: s.evre, boy: s.yilan.length, skor: s.skor, sv: s.seviye, hiz: s.hiz, ...ist, ...(A.ek?.() ?? {}) }; };
    window.__bot = (t, kare) => {
      const s = A.oku();
      if (s.evre !== evre) { if (s.evre === "son") ist.kayip.push(`${t.toFixed(1)}:${s.neden ?? ""}`); evre = s.evre; evreT = t; kayipta = false; }
      ist.enUzun = Math.max(ist.enUzun, s.yilan.length); ist.enSkor = Math.max(ist.enSkor, s.skor); ist.enSeviye = Math.max(ist.enSeviye, s.seviye ?? 0);
      const yf = s.yemler.map((f) => `${f.x},${f.y}`).join(" ");
      if (s.evre === "oyun" && yf !== yemOnce) {
        yemOnce = yf; ist.yem++;
        for (const f of s.yemler) { if (s.yilan.some((c) => c.x === f.x && c.y === f.y)) ist.yemGovdede++; if (A.duvar(f.x, f.y)) ist.yemDuvarda++; }
      }
      if (A.once?.(t, s)) return;
      if (s.evre === "bas" && t >= sen.bas && t - basildi > 1) { basildi = t; kosu++; I.tap(A.basla); return; }
      if (s.evre === "son" && t - evreT >= (sen.bekle ?? 4.5) && t < sen.son - 25 && t - basildi > 1) { basildi = t; kosu++; I.tap(A.tekrar); return; }
      if (s.evre === "mola") { if (t - molaT > 1.6) { molaT = t; I.tap("KeyP"); } return; }
      if (s.evre !== "oyun") return;
      if (mola.length && t >= mola[0]) { mola.shift(); molaT = t; I.tap("KeyP"); return; }
      if ((kay.length && t >= kay[0]) || t >= sen.son) { if (!kayipta) { kayipta = true; kay.shift(); } }
      const a = A.anahtar?.(s) ?? `${s.yilan[0].x},${s.yilan[0].y},${s.yilan.length}`;
      if (a === sonAnahtar || s.kuyruk > 0) return;
      sonAnahtar = a;
      if (kayipta) { // dikkatsizlik: gövde yandaysa ona döner, yoksa düz gidip duvara çarpar
        const m = harita(A, s), b = s.yilan[0];
        for (const v of YON) { if ((v.x === s.yon.x && v.y === s.yon.y) || (v.x === -s.yon.x && v.y === -s.yon.y)) continue; const k = komsu(A, b.x + v.x, b.y + v.y); if (k >= 0 && m[k] > 2 && m[k] < 1e9) { tus(v); return; } }
        return;
      }
      const r = (A.sec ?? ((q) => sec(A, q, A.ceza?.(q))))(s, t);
      if (r?.length && (r[0].x !== s.yon.x || r[0].y !== s.yon.y)) tus(r[0]);
      A.sonra?.(s, r, t);
    };
  };
})();
