import { useEffect, useRef, useState } from 'react';
import { AbyssGame } from './game/engine';
import { SKINS, type Direction, type UiSnapshot, type UpgradeId } from './game/types';

const initialUi: UiSnapshot = {
  status: 'menu', mode: 'voyage', stage: 0, depth: 1,
  stageName: 'SESSİZ SIZINTI', stageSubtitle: 'Işık burada hâlâ saf.',
  score: 0, best: Number(localStorage.getItem('abis-best') || 0), newRecord: false, food: 0, totalFood: 0, quota: 6,
  combo: 1, comboTime: 0, energy: 1, maxEnergy: 3, pulseReady: true, length: 7,
  elapsed: 0, shield: 0, bossName: '', bossTitle: '', bossHp: 0, bossMaxHp: 0,
  bossVulnerable: false, objective: '', upgrades: [], upgradeStacks: {}, deathCause: '',
  muted: localStorage.getItem('abis-muted') === '1', skin: localStorage.getItem('abis-skin') || 'abyss',
  unlockedSkins: ['abyss'], newUnlock: '', countdown: 0, notice: '', noticeKey: 0,
};

const score = (value: number) => Math.round(value).toLocaleString('tr-TR');
const time = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

function Mark({ small = false }: { small?: boolean }) {
  return (
    <span className={`mark ${small ? 'mark-small' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 42 42" fill="none">
        <path d="M7 29C12 14 17 34 23 17C27 6 32 12 35 8" />
        <path d="M7 35C15 25 20 40 28 27C32 20 34 22 36 20" />
        <circle cx="34.5" cy="8.5" r="2.2" />
      </svg>
    </span>
  );
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6L8 10H4Z" />
      {muted ? <path d="m17 9 4 6m0-6-4 6" /> : <><path d="M16 9c1.5 1.6 1.5 4.4 0 6" /><path d="M19 6c3.2 3.3 3.2 8.7 0 12" /></>}
    </svg>
  );
}

function FullscreenIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" /></svg>;
}

function UpgradeGlyph({ id }: { id: UpgradeId }) {
  const paths: Record<UpgradeId, React.ReactNode> = {
    resonance: <><circle cx="24" cy="24" r="5" /><circle cx="24" cy="24" r="12" /><path d="M24 4v5m0 30v5M4 24h5m30 0h5" /></>,
    battery: <><path d="M15 8h18v32H15zM20 4h8v4M20 32l5-10-4-5 8-5" /></>,
    membrane: <><path d="M24 5 38 12v12c0 9-6 15-14 19-8-4-14-10-14-19V12L24 5Z" /><path d="m17 25 5 5 10-12" /></>,
    metabolism: <><path d="M10 29c0-9 7-17 17-17 5 0 9 2 11 5-1 12-8 20-20 20" /><path d="M9 40c3-10 10-17 22-22M13 24l7 2m-3 7 7 1" /></>,
    predator: <><path d="m7 12 10 5 7-10 7 10 10-5-4 25H11L7 12Z" /><path d="m16 25 5 3m11-3-5 3M21 34h6" /></>,
    afterglow: <><path d="M24 5v8m0 22v8M5 24h8m22 0h8M10.5 10.5l6 6m15 15 6 6m0-27-6 6m-15 15-6 6" /><circle cx="24" cy="24" r="7" /></>,
    swift: <><path d="M5 15h22M10 24h29M5 33h22" /><path d="m27 8 8 7-8 7m0 4 8 7-8 7" /></>,
    harvest: <><path d="M24 42V19M24 29C12 29 8 20 8 11c10 0 16 6 16 18Zm0-7c12 0 16-7 16-16-10 0-16 6-16 16Z" /></>,
  };
  return <svg className="upgrade-glyph" viewBox="0 0 48 48" fill="none" aria-hidden="true">{paths[id]}</svg>;
}

function Key({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <kbd className={wide ? 'key key-wide' : 'key'}>{children}</kbd>;
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<AbyssGame | null>(null);
  const [ui, setUi] = useState<UiSnapshot>(initialUi);

  useEffect(() => {
    if (!canvasRef.current) return;
    const game = new AbyssGame(canvasRef.current, setUi);
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  const game = () => gameRef.current;
  const inRun = ui.status !== 'menu';
  const stageProgress = ui.quota ? Math.min(1, ui.food / ui.quota) : ui.bossMaxHp ? 1 - ui.bossHp / ui.bossMaxHp : 0;

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const touchDir = (dir: Direction) => game()?.queueDirection(dir);

  return (
    <main className={`game-shell status-${ui.status}`}>
      <canvas ref={canvasRef} className="game-canvas" aria-label="ABİS oyun alanı" />
      <div className="grain" aria-hidden="true" />

      <div className="utility-bar">
        <button className="icon-button" onClick={() => game()?.toggleMute()} aria-label={ui.muted ? 'Sesi aç' : 'Sesi kapat'} title="Ses [V]">
          <SoundIcon muted={ui.muted} />
        </button>
        <button className="icon-button" onClick={fullscreen} aria-label="Tam ekran" title="Tam ekran">
          <FullscreenIcon />
        </button>
      </div>

      {ui.status === 'menu' && (
        <section className="menu-screen">
          <header className="menu-topline">
            <div className="brand-lockup"><Mark small /><span>ABİS / YILAN PROTOKOLÜ</span></div>
            <span className="menu-coordinate">36° 12′ K · BASINÇ: LİMİTSİZ</span>
          </header>

          <div className="menu-grid">
            <div className="hero-copy">
              <div className="eyebrow"><span /> DERİNLERDE IŞIK YENİ BİR AV</div>
              <h1>AB<span>İ</span>S</h1>
              <p className="hero-tagline">Işığı tüket.<br />Karanlığı aş.</p>
              <p className="hero-description">Işıkları ye, uzunlaş. Duvarlara, kendi izine ve derinliğin avcılarına çarpma. Her yem sana savunma için bir yankı yükü verir.</p>
              <div className="skin-select">
                <span className="micro-label">ZAR / GÖRÜNÜM</span>
                <div className="skin-options">
                  {SKINS.map((skin) => {
                    const unlocked = ui.unlockedSkins.includes(skin.id);
                    return (
                      <button key={skin.id} className={`skin-button skin-${skin.id} ${ui.skin === skin.id ? 'selected' : ''}`} disabled={!unlocked} onClick={() => game()?.setSkin(skin.id)} title={unlocked ? skin.name : skin.requirement}>
                        <i /><span>{skin.name}</span>{!unlocked && <small>KİLİTLİ</small>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="launch-panel">
              <div className="panel-index">01 — DALIŞI SEÇ</div>
              <div className="mode-switch" role="group" aria-label="Oyun modu">
                <button className={ui.mode === 'voyage' ? 'active' : ''} onClick={() => game()?.setMode('voyage')}>
                  <span className="mode-number">05</span><span><strong>SEFER</strong><small>5 katman · 2 boss</small></span>
                </button>
                <button className={ui.mode === 'endless' ? 'active' : ''} onClick={() => game()?.setMode('endless')}>
                  <span className="mode-number">∞</span><span><strong>SONSUZ</strong><small>Artan basınç · skor avı</small></span>
                </button>
              </div>
              <button className="launch-button" onClick={() => game()?.start()}>
                <span><small>{ui.mode === 'voyage' ? 'İLK KATMAN SENİ BEKLİYOR' : 'AKINTI SENİ BEKLİYOR'}</small>DALIŞA BAŞLA</span>
                <span className="launch-arrow"><ArrowIcon /></span>
              </button>
              <div className="enter-hint"><Key>ENTER</Key><span>ile başlat</span></div>

              <div className="control-guide">
                <div className="guide-row">
                  <div className="guide-keys arrows"><Key>↑</Key><span><Key>←</Key><Key>↓</Key><Key>→</Key></span></div>
                  <div><strong>YÖN VER</strong><small>Ok tuşları veya WASD</small></div>
                </div>
                <div className="guide-row"><Key wide>SPACE</Key><div><strong>YANKI DARBESİ</strong><small>1 yük harca, yakındaki tehditleri söndür</small></div></div>
                <div className="guide-row"><Key>ESC</Key><div><strong>DURAKLAT</strong><small>R ile dalışı yeniden başlat</small></div></div>
              </div>
              <div className="best-line"><span>EN İYİ SKOR</span><strong>{score(ui.best)}</strong></div>
            </div>
          </div>
          <footer className="menu-footer"><span>YEM YE · UZUNLA · HAYATTA KAL</span><span>{ui.newUnlock || 'HER DALIŞTA YENİ BİR AKINTI'}</span></footer>
        </section>
      )}

      {inRun && (
        <section className="hud" aria-label="Oyun bilgileri">
          <div className="hud-top">
            <div className="hud-stage">
              <Mark small />
              <div><span className="micro-label">KATMAN {String(ui.depth).padStart(2, '0')} {ui.mode === 'endless' && '/ SONSUZ'}</span><strong>{ui.stageName}</strong></div>
            </div>
            <div className="hud-score">
              <span className="micro-label">IŞIK DEĞERİ</span>
              <strong>{score(ui.score)}</strong>
              {ui.combo > 1 && <div className="combo"><b>×{ui.combo}</b><span><i style={{ width: `${Math.min(100, ui.comboTime / (4 + (ui.upgradeStacks.metabolism || 0) * 1.5) * 100)}%` }} /></span></div>}
            </div>
            <div className="hud-energy">
              <span className="micro-label">YANKI YÜKÜ <em>[SPACE]</em></span>
              <div className={`energy-pips ${ui.pulseReady ? 'ready' : ''}`}>
                {Array.from({ length: ui.maxEnergy }, (_, i) => <i key={i} className={i < ui.energy ? 'filled' : ''} />)}
              </div>
              {ui.shield > 0 && <span className="shield-label">FAZ ZARI ×{ui.shield}</span>}
            </div>
          </div>

          {ui.bossMaxHp > 0 && ui.bossHp > 0 && (
            <div className={`boss-hud ${ui.bossVulnerable ? 'vulnerable' : ''}`}>
              <div><span>{ui.bossTitle}</span><strong>{ui.bossName}</strong></div>
              <div className="boss-track">{Array.from({ length: ui.bossMaxHp }, (_, i) => <i key={i} className={i < ui.bossHp ? 'alive' : ''} />)}</div>
              <span className="boss-state">{ui.bossVulnerable ? 'ÇEKİRDEK AÇIK' : 'ZIRH KAPALI'}</span>
            </div>
          )}

          {ui.notice && ui.status === 'playing' && <div key={ui.noticeKey} className="notice">{ui.notice}</div>}

          <div className="hud-bottom">
            <div className="run-stat"><span>UZUNLUK</span><strong>{String(ui.length).padStart(2, '0')}</strong></div>
            <div className="objective-wrap">
              <div className="objective-text"><span>{ui.objective}</span><b>{Math.round(stageProgress * 100)}%</b></div>
              <div className="objective-track"><i style={{ width: `${stageProgress * 100}%` }} /></div>
            </div>
            <div className="run-stat align-right"><span>SÜRE</span><strong>{time(ui.elapsed)}</strong></div>
          </div>
        </section>
      )}

      {ui.status === 'countdown' && (
        <div className="countdown-overlay">
          <span className="micro-label">KATMAN {String(ui.depth).padStart(2, '0')}</span>
          <h2>{ui.stageName}</h2>
          <p>{ui.stageSubtitle}</p>
          <div className="count-number" key={Math.ceil(ui.countdown)}>{Math.ceil(ui.countdown)}</div>
          <div className="count-controls"><Key>WASD</Key><span>veya ok tuşlarıyla yön ver</span></div>
        </div>
      )}

      {ui.status === 'upgrade' && (
        <section className="modal-screen upgrade-screen">
          <div className="modal-kicker">KATMAN AŞILDI · VÜCUDUN AKINTIYA UYUM SAĞLIYOR</div>
          <h2>BİR MUTASYON SEÇ</h2>
          <p>Seçimin bu dalışın sonuna kadar seninle kalır.</p>
          <div className="upgrade-grid">
            {ui.upgrades.map((upgrade, i) => (
              <button className="upgrade-card" key={upgrade.id} onClick={() => game()?.chooseUpgrade(i)}>
                <span className="upgrade-number">0{i + 1}</span>
                <UpgradeGlyph id={upgrade.id} />
                <span className="micro-label">{ui.upgradeStacks[upgrade.id] ? `SEVİYE ${(ui.upgradeStacks[upgrade.id] || 0) + 1}` : 'YENİ UYUM'}</span>
                <h3>{upgrade.name}</h3>
                <strong>{upgrade.description}</strong>
                <p>{upgrade.detail}</p>
                <span className="choose-key"><Key>{i + 1}</Key> SEÇ</span>
              </button>
            ))}
          </div>
          <span className="modal-footnote">1 / 2 / 3 tuşlarıyla da seçebilirsin</span>
        </section>
      )}

      {ui.status === 'paused' && (
        <section className="modal-screen compact-modal">
          <div className="modal-kicker">AKINTI ASKIYA ALINDI</div>
          <h2>DALIŞ DURDU</h2>
          <p>Nefeslen. Derinlik seni bekliyor.</p>
          <button className="primary-modal-button" onClick={() => game()?.togglePause()}>DEVAM ET <Key>ESC</Key></button>
          <div className="modal-actions"><button onClick={() => game()?.restart()}>YENİDEN <Key>R</Key></button><button onClick={() => game()?.returnToMenu()}>ANA MENÜ <Key>M</Key></button></div>
        </section>
      )}

      {ui.status === 'gameover' && (
        <section className="modal-screen end-screen">
          <div className="end-symbol broken"><Mark /></div>
          <div className="modal-kicker">DALIŞ SONLANDI / KATMAN {String(ui.depth).padStart(2, '0')}</div>
          <h2>IŞIK SÖNDÜ</h2>
          <p className="death-cause">{ui.deathCause}</p>
          <div className="end-score"><span>SKOR</span><strong>{score(ui.score)}</strong>{ui.newRecord && <b>YENİ REKOR</b>}</div>
          <div className="end-stats"><div><span>IŞIK</span><strong>{ui.totalFood}</strong></div><div><span>UZUNLUK</span><strong>{ui.length}</strong></div><div><span>SÜRE</span><strong>{time(ui.elapsed)}</strong></div></div>
          {ui.newUnlock && <div className="unlock-banner">{ui.newUnlock}</div>}
          <button className="primary-modal-button" onClick={() => game()?.restart()}>TEKRAR DAL <Key>ENTER</Key></button>
          <button className="text-button" onClick={() => game()?.returnToMenu()}>Ana menüye dön <Key>M</Key></button>
        </section>
      )}

      {ui.status === 'victory' && (
        <section className="modal-screen end-screen victory-screen">
          <div className="victory-rings" aria-hidden="true"><i /><i /><i /></div>
          <div className="modal-kicker">SEFER TAMAMLANDI / KALP SÖNDÜRÜLDÜ</div>
          <h2>KARANLIK AŞILDI</h2>
          <p className="death-cause">Işığın derinliklerden daha kalıcıydı.</p>
          <div className="end-score"><span>SEFER SKORU</span><strong>{score(ui.score)}</strong></div>
          <div className="end-stats"><div><span>IŞIK</span><strong>{ui.totalFood}</strong></div><div><span>UZUNLUK</span><strong>{ui.length}</strong></div><div><span>SÜRE</span><strong>{time(ui.elapsed)}</strong></div></div>
          <div className="unlock-banner">{ui.newUnlock ? `${ui.newUnlock} · ANA MENÜDEN SEÇEBİLİRSİN` : 'KOR ZARI HAZIR · ANA MENÜDEN SEÇEBİLİRSİN'}</div>
          <button className="primary-modal-button" onClick={() => game()?.restart()}>YENİ SEFER <Key>ENTER</Key></button>
          <button className="text-button" onClick={() => game()?.returnToMenu()}>Zarı değiştir <Key>M</Key></button>
        </section>
      )}

      <div className="touch-controls" aria-label="Dokunmatik kontroller">
        <div className="touch-dpad"><button onPointerDown={() => touchDir('up')}>↑</button><button onPointerDown={() => touchDir('left')}>←</button><button onPointerDown={() => touchDir('down')}>↓</button><button onPointerDown={() => touchDir('right')}>→</button></div>
        <button className="touch-pulse" onPointerDown={() => game()?.usePulse()}>YANKI</button>
      </div>
    </main>
  );
}

export default App;
