// Bu videonun oyunlarına özel kayıt ayarları. Numaralar zip numarasıdır (oyunlar/<n>.zip).
// Kaydın dosya adı izleme numarasıyla başlar (numara.json); zip numarası dosya adına ve commit mesajına yazılmaz.
// Aracı: genel/scripts/oyun-kaydi/. Alanların açıklaması: genel/docs/is-sirasi.md
// Hepsi 1920x1080 pencerede kaydedilir: prompt tam bu boyutu doldurmayı istiyor.
// Oyunlarda düzeltme yapılmaz; `ac` yalnız botun oyunun durumunu okumasını sağlar.
const g = "(window as any).__g";
export default {
  1: {
    dosya: "kintsugi", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { cinzel: [500, 600, 700, 800], "jetbrains-mono": [500, 600, 700], "plus-jakarta-sans": [400, 500, 600, 700] },
    ac: ["const [hud, setHud]", `${g} = stateRef;\n  const [hud, setHud]`],
  },
  2: {
    dosya: "sir", tamEkran: true, saniye: 210, mb: 19,
    fontlar: { "alegreya-sans": [400, 700, 800], marcellus: [400] },
    ac: ["const game = new Game(", `const game = ${g} = new Game(`],
  },
  3: {
    dosya: "pelagic", tamEkran: true, saniye: 180, mb: 15,
    fontlar: { "dm-mono": [400, 500], manrope: [300, 400, 500, 600, 700, 800] },
    ac: ["const inputRef = useRef", `${g} = { gameRef, statusRef };\n  const inputRef = useRef`],
  },
  4: {
    dosya: "yilan-loop", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { orbitron: [500, 700, 900], rajdhani: [400, 500, 600, 700], "jetbrains-mono": [400, 600] },
  },
  5: {
    dosya: "sumi", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { "cormorant-garamond": [400, 500, 600], "dm-sans": [400, 500, 600] },
  },
  6: {
    dosya: "kuyrukyildizi", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { cinzel: [400, 600, 700, 800], "jetbrains-mono": [500, 700], manrope: [300, 400, 500, 600, 700] },
    ac: ["const engine = new GameEngine(", `const engine = ${g} = new GameEngine(`],
  },
  7: {
    dosya: "yildiz-yilani", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { cinzel: [600, 700, 900], manrope: [400, 500, 600, 700] },
    ac: ["const game = createGame(", `const game = ${g} = createGame(`],
  },
  8: {
    dosya: "ay-sarmali", tamEkran: true, saniye: 240, mb: 21,
    fontlar: { cinzel: [400, 500, 600, 700], "cormorant-garamond": [400, 500, "400-italic", "500-italic"], jost: [300, 400, 500, 600] },
    acDosya: "src/components/Game.tsx",
    ac: ["const controller = new GameController(", `const controller = ${g} = new GameController(`],
  },
  9: {
    dosya: "abis", tamEkran: true, saniye: 270, mb: 24, tohum: 6,
    fontlar: { "dm-mono": [300, 400, 500], manrope: [400, 500, 600, 700], syne: [500, 600, 700, 800] },
    ac: ["const game = new AbyssGame(", `const game = ${g} = new AbyssGame(`],
  },
  10: {
    dosya: "yanki", tamEkran: true, saniye: 240, mb: 21,
    acDosya: "src/components/GameCanvas.tsx",
    ac: ["const engine = new SnakeEngine(", `const engine = ${g} = new SnakeEngine(`],
  },
};
