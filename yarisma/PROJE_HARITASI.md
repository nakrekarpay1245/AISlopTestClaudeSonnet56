# Proje Haritası — AISlopTestClaudeSonnet56

Bu depo, **10 farklı yapay zeka modeli** ile aynı görev ([AIPromt.md](AIPromt.md): *Modern Nokia 3310 Snake*) üzerinde yapılan kodlama yarışmasının tüm oyun çıktılarını, kayıt botlarını, video/ses varlıklarını, ekran görüntülerini ve model logolarını barındırır.

---

## 1. Kök Dizin Dosyaları

| Dosya | Açıklama |
| --- | --- |
| `.gitattributes` | Git satır sonu / dosya öznitelik ayarları |
| `README.md` | Kısa depo başlığı |
| `AIPromt.md` | Tüm modellere verilen ortak kodlama yarışması görevi (Modern Nokia 3310 Snake) |
| `AIModelList.md` | Testte yer alan 10 yapay zeka modelinin listesi ve notları |
| `GeminiTTS-Tags.txt` | Gemini TTS seslendirme etiketleri not dosyası |
| `PROJE_HARITASI.md` | Bu dosya (proje dizin ve içerik haritası) |

---

## 2. Üst Düzey Klasör Özeti

```text
AISlopTestClaudeSonnet56/
├── 1/                      # Oyun 01 — AY SARMALI
├── 2/                      # Oyun 02 — KINTSUGI
├── 3/                      # Oyun 03 — SIR
├── 4/                      # Oyun 04 — KUYRUKYILDIZI
├── 5/                      # Oyun 05 — PELAGIC
├── 6/                      # Oyun 06 — YILDIZ YILANI
├── 7/                      # Oyun 07 — SUMI
├── 8/                      # Oyun 08 — ABİS
├── 9/                      # Oyun 09 — YILAN LOOP
├── 10/                     # Oyun 10 — YANKI
├── kayit/                  # Otomatik oyun kaydı ayarları ve her oyun için bot scriptleri
├── model-logolari/         # ZIP/model eşleşmeli PNG logolar (zip-01 .. zip-10)
├── oyun-ekran-goruntuleri/ # 10 oyundan 2'şer adet 1920x1080 JPG kare + önizleme
└── public/                 # Video kayıtları, SVG hareket ikonları, bayraklar ve ses dosyaları
```

---

## 3. Oyun Klasörleri (`1/` – `10/`)

Tüm oyun klasörleri Vite + TypeScript + React tabanlı bağımsız web projeleridir (`index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`).

### `1/` — AY SARMALI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/audio/`:** `soundEngine.ts`
- **`src/components/`:** `GameOverOverlay.tsx`, `HUD.tsx`, `PauseOverlay.tsx`, `TitleOverlay.tsx`
- **`src/game/`:** `constants.ts`, `engine.ts`, `renderer.ts`
- **`src/types/`:** `game.ts`
- **`src/utils/`:** `cn.ts`

### `2/` — KINTSUGI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/game/`:** `art.ts`, `audio.ts`, `game.ts`, `sprites.ts`
- **`src/utils/`:** `cn.ts`

### `3/` — SIR
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`src/`:** `App.tsx` (tek dosya ağırlıklı oyun mantığı), `index.css`, `main.tsx`
- **`src/utils/`:** `cn.ts`

### `4/` — KUYRUKYILDIZI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **Ekran görüntüleri (kök):** `shot-bot.png`, `shot-game.png`, `shot-play.png`
- **`scripts/`:** `bot-test.mjs`, `bot2.mjs`, `debug-input.mjs`, `loop-probe.mjs`, `raf-check.mjs`, `test-game.mjs`, `trace.mjs`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/components/`:** `Hud.tsx`, `Overlays.tsx`
- **`src/game/`:** `audio.ts`, `engine.ts`, `renderer.ts`, `types.ts`
- **`src/utils/`:** `cn.ts`

### `5/` — PELAGIC
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`public/`:** `favicon.svg`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/game/`:** `audio.ts`, `SnakeEngine.ts`, `types.ts`
- **`src/utils/`:** `cn.ts`
- **`test-artifacts/`:** `01-menu.png`, `02-playing.png`, `03-ate-food.png`, `04-gameover.png`, `05-restarted.png`, `check-404.mjs`, `controls-test.mjs`, `layout-test.mjs`, `perf-dpr1.mjs`, `perf-test.mjs`, `test.mjs`

### `6/` — YILDIZ YILANI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`.playtest/`:** `01-menu.png`, `02-playing.png`, `03-dead.png`, `04-restarted.png`, `final-01-menu.png`, `final-02-gameplay.png`, `final-03-compact.png`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/game/`:** `audio.ts`, `engine.ts`, `render.ts`, `sprites.ts`, `types.ts`
- **`src/utils/`:** `cn.ts`

### `7/` — SUMI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`, `vite-env.d.ts`
- **`src/game/`:** `audio.ts`, `config.ts`, `engine.ts`, `render.ts`
- **`src/ui/`:** `Hud.tsx`, `Screens.tsx`
- **`src/utils/`:** `cn.ts`

### `8/` — ABİS
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`shots/`:** 34 adet test/debug ekran görüntüsü (`01-title.png` .. `12-restarted.png`, `A-paused.png` .. `M-gameover.png`, `crop-play.png`, `dbg-crop.png`, `full-play.png`, `head.png`, `pose-crop.png`, `pose-full.png`)
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/components/`:** `Game.tsx`, `Hud.tsx`, `Icons.tsx`, `Overlays.tsx`
- **`src/game/`:** `audio.ts`, `controller.ts`, `core.ts`, `renderer.ts`, `themes.ts`
- **`src/utils/`:** `cn.ts`
- **`test/`:** `dbg.mjs`, `dbg2.mjs`, `dbg3.mjs`, `death.mjs`, `final.mjs`, `head.mjs`, `play.mjs`, `pose.mjs`, `shot.mjs`, `start.mjs`, `start2.mjs`, `verify.mjs`

### `9/` — YILAN LOOP
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/game/`:** `audio.ts`, `engine.ts`, `renderer.ts`, `types.ts`
- **`src/utils/`:** `cn.ts`

### `10/` — YANKI
- **Kök:** `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `README.md`
- **`artifacts/`:** 16 adet ekran görüntüsü (`yanki-1280.png`, `yanki-1440.png`, `yanki-1920.png`, `yanki-endless-wrap.png`, `yanki-final-desktop.png`, `yanki-final-mobile.png`, `yanki-gameover.png`, `yanki-help.png`, `yanki-mobile.png`, `yanki-paused.png`, `yanki-playing-longrun.png`, `yanki-production-1920.png`, `yanki-production-mobile.png`, `yanki-records.png`, `yanki-self-collision.png`, `yanki-victory.png`)
- **`public/fonts/`:** `manrope-latin*.woff2`, `plex-mono-latin*.woff2`, `space-grotesk-latin*.woff2`
- **`scripts/`:** `engine-test.mjs`, `playtest.mjs`, `production-test.mjs`, `render-test.mjs`, `smoke-test.mjs`
- **`src/`:** `App.tsx`, `index.css`, `main.tsx`
- **`src/components/`:** `GameCanvas.tsx`, `GameDialog.tsx`, `Icons.tsx`
- **`src/game/`:** `audio.ts`, `engine.ts`, `renderer.ts`, `storage.ts`
- **`src/utils/`:** `cn.ts`

---

## 4. `kayit/` — Otomatik Kayıt ve Botlar

Oyunların otomatik olarak oynanıp video kaydının alınması için kullanılan yapılandırma ve bot scriptleri.

- `ayar.mjs` — Kayıt ayar scripti
- `numara.json` — Numaralandırma/eşleştirme yapılandırması
- **`bots/`:**
  - `ortak.js` — Tüm botlar için ortak yardımcılar
  - `bot1.js` – `bot10.js` — Her oyun (`1`–`10`) için ayrı oynanış botu

---

## 5. `model-logolari/` — Model Logoları

- `README.md`
- `zip-01.png` – `zip-10.png` (10 adet PNG logo)

---

## 6. `oyun-ekran-goruntuleri/` — Oyun Ekran Görüntüleri

10 oyundan 2'şer adet **1920×1080 JPG** temiz oyun karesi (toplam 20 kare) ve kontrol amaçlı önizleme sayfası.

- `README.md`
- `onizleme.jpg` (20 karelik önizleme kolajı)
- `01-ay-sarmali-01.jpg`, `01-ay-sarmali-02.jpg`
- `02-kintsugi-01.jpg`, `02-kintsugi-02.jpg`
- `03-sir-01.jpg`, `03-sir-02.jpg`
- `04-kuyrukyildizi-01.jpg`, `04-kuyrukyildizi-02.jpg`
- `05-pelagic-01.jpg`, `05-pelagic-02.jpg`
- `06-yildiz-yilani-01.jpg`, `06-yildiz-yilani-02.jpg`
- `07-sumi-01.jpg`, `07-sumi-02.jpg`
- `08-abis-01.jpg`, `08-abis-02.jpg`
- `09-yilan-loop-01.jpg`, `09-yilan-loop-02.jpg`
- `10-yanki-01.jpg`, `10-yanki-02.jpg`

---

## 7. `public/` — Medya, Video ve Görsel Varlıklar

- **`public/assets/`:**
  - `flags.PNG`
  - **`motion/`:** 50 adet animasyon/arayüz SVG ikonu (`bot-*.svg`, `chat-*.svg`, `food-*.svg`, `key-*.svg`, `snake-*.svg`, `status-*.svg`, `zip-*.svg`, vb.)
- **`public/recordings/`:**
  - `index.html` — Video kayıtları galeri sayfası
  - `01-ay-sarmali.mp4` – `10-yanki.mp4` (10 adet oyun oynanış videosu)
  - **`thumbs/`:** `01-ay-sarmali.jpg` – `10-yanki.jpg` (10 adet küçük önizleme görseli)
- **`public/ses/`:**
  - `acilis.wav` — Açılış sesi
  - `film.m4a` — Ana film / seslendirme kaydı
