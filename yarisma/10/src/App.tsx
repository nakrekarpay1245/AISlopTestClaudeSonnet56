import { useCallback, useEffect, useRef, useState } from 'react';
import GameCanvas from './components/GameCanvas';
import GameDialog from './components/GameDialog';
import { Icon, SeedMark, SnakeMark } from './components/Icons';
import { audio } from './game/audio';
import { createInitialState, RHYTHMS, type Direction, type GameEvent, type GameMode, type GameState, type SnakeEngine } from './game/engine';
import type { FieldRenderer } from './game/renderer';
import { addRun, formatScore, formatTime, loadSave, writeSave, type SaveData } from './game/storage';

const directionKeys: Record<string, Direction> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
};

const statusText = {
  ready: 'YOLCULUĞA HAZIR', countdown: 'BAŞLIYOR', playing: 'AKIŞTASIN',
  paused: 'KÜÇÜK BİR MOLA', over: 'YOLCULUK BİTTİ', won: 'YÖRÜNGE SENİN',
};

const milestones = [
  { at: 1, title: 'İlk kıvılcım', caption: 'Her iz, bir adımla başlar.' },
  { at: 5, title: 'Ritmi bul', caption: 'Yeni ritim. Yeni bir sen.' },
  { at: 15, title: 'Yörüngeyi aş', caption: 'Sınırlarının biraz ötesine.' },
];

export default function App() {
  const [game, setGame] = useState<GameState>(() => createInitialState());
  const [save, setSave] = useState<SaveData>(loadSave);
  const [modal, setModal] = useState<'help' | 'records' | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [toast, setToast] = useState<{ title: string; detail: string; id: number } | null>(null);
  const engineRef = useRef<SnakeEngine | null>(null);
  const rendererRef = useRef<FieldRenderer | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const saveRef = useRef(save);
  const runRecorded = useRef(false);
  const wasActiveBeforeModal = useRef(false);
  const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTurnSound = useRef(0);
  saveRef.current = save;

  const notify = useCallback((title: string, detail: string) => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setToast({ title, detail, id: Date.now() });
    toastTimeout.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const updateSave = useCallback((updater: (previous: SaveData) => SaveData) => {
    setSave((previous) => {
      const next = updater(previous);
      saveRef.current = next;
      writeSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    audio.setEnabled(save.sound);
  }, [save.sound]);

  useEffect(() => {
    audio.setPlaying(game.phase === 'playing');
  }, [game.phase]);

  const focusGame = useCallback(() => {
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  const recordRun = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || runRecorded.current || engine.state.score <= 0) return;
    runRecorded.current = true;
    const state = engine.state;
    updateSave((previous) => addRun(previous, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      score: state.score, eaten: state.eaten, mode: state.mode, seconds: Math.floor(state.elapsed), date: Date.now(),
    }));
  }, [updateSave]);

  const begin = useCallback((direction: Direction = 'right') => {
    audio.unlock();
    recordRun();
    setModal(null);
    setToast(null);
    runRecorded.current = false;
    const engine = engineRef.current;
    if (!engine) return;
    engine.start(engine.state.mode, direction, saveRef.current.best);
    focusGame();
  }, [focusGame, recordRun]);

  const handleDirection = useCallback((direction: Direction) => {
    audio.unlock();
    const phase = engineRef.current?.state.phase;
    if (modal) return;
    if (!phase || phase === 'ready') begin(direction);
    else {
      engineRef.current?.queueDirection(direction);
      focusGame();
    }
  }, [begin, focusGame, modal]);

  const togglePause = useCallback(() => {
    audio.unlock();
    engineRef.current?.togglePause();
    focusGame();
  }, [focusGame]);

  const toggleSound = useCallback(() => {
    const enabled = !saveRef.current.sound;
    audio.unlock();
    audio.setEnabled(enabled);
    if (enabled) audio.play('ui');
    updateSave((previous) => ({ ...previous, sound: enabled }));
  }, [updateSave]);

  const toggleFullscreen = useCallback(async () => {
    audio.play('ui');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else notify('Bu görünüm zaten senin.', 'Tarayıcın tam ekranı desteklemiyor.');
    } catch {
      notify('Küçük bir engel.', 'Tam ekranı bu tarayıcıda açamadık.');
    }
    focusGame();
  }, [focusGame, notify]);

  const openModal = useCallback((type: 'help' | 'records') => {
    const phase = engineRef.current?.state.phase;
    wasActiveBeforeModal.current = phase === 'playing' || phase === 'countdown';
    if (wasActiveBeforeModal.current) engineRef.current?.pause();
    setModal(type);
    audio.play('ui');
  }, []);

  const closeModal = useCallback(() => {
    setModal(null);
    if (wasActiveBeforeModal.current) engineRef.current?.resume();
    wasActiveBeforeModal.current = false;
    focusGame();
  }, [focusGame]);

  const playFromModal = useCallback(() => {
    const phase = engineRef.current?.state.phase;
    wasActiveBeforeModal.current = false;
    if (phase === 'playing' || phase === 'paused' || phase === 'countdown') {
      setModal(null);
      engineRef.current?.resume();
      focusGame();
    } else begin();
  }, [begin, focusGame]);

  const prepareMode = useCallback((mode: GameMode) => {
    const phase = engineRef.current?.state.phase;
    if (phase === 'playing' || phase === 'paused' || phase === 'countdown') return;
    audio.play('ui');
    setToast(null);
    engineRef.current?.prepare(mode);
    focusGame();
  }, [focusGame]);

  const goToGame = useCallback(() => {
    if (modal) closeModal();
    audio.play('ui');
    focusGame();
  }, [closeModal, focusGame, modal]);

  const handleGameEvent = (event: GameEvent) => {
    rendererRef.current?.onEvent(event);
    switch (event.type) {
      case 'start': audio.play('start'); break;
      case 'go': audio.play('go'); break;
      case 'turn': {
        const now = performance.now();
        if (now - lastTurnSound.current > 85) { audio.play('turn'); lastTurnSound.current = now; }
        break;
      }
      case 'eat': {
        audio.play('eat');
        const state = engineRef.current?.state;
        if (state) updateSave((previous) => ({ ...previous, best: Math.max(previous.best, state.score) }));
        if (state?.eaten === 1) notify('İlk kıvılcım!', '+10 puan. Güzel bir başlangıç.');
        break;
      }
      case 'level':
        audio.play('level');
        notify(event.level === 2 ? 'Ritmi buldun.' : 'Yankın güçleniyor.', `Seviye ${event.level} · Biraz daha hızlı.`);
        break;
      case 'death': audio.play('death'); recordRun(); break;
      case 'win': audio.play('win'); recordRun(); break;
      case 'pause': audio.play('pause'); break;
      case 'resume': audio.play('resume'); break;
    }
  };
  const gameEventRef = useRef(handleGameEvent);
  gameEventRef.current = handleGameEvent;

  const actions = useRef({ begin, handleDirection, togglePause, toggleSound, toggleFullscreen, openModal, closeModal });
  actions.current = { begin, handleDirection, togglePause, toggleSound, toggleFullscreen, openModal, closeModal };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const current = engineRef.current?.state.phase;
      if (modal) {
        if (key === 'm' && !event.repeat) { event.preventDefault(); actions.current.toggleSound(); }
        return;
      }
      if (directionKeys[key]) {
        event.preventDefault();
        actions.current.handleDirection(directionKeys[key]);
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        if (event.repeat) return;
        if (current === 'ready' || current === 'over' || current === 'won') actions.current.begin();
        else actions.current.togglePause();
      } else if (key === 'r' && !event.repeat) {
        event.preventDefault(); actions.current.begin();
      } else if ((key === 'p' || key === 'Escape') && !event.repeat) {
        event.preventDefault(); actions.current.togglePause();
      } else if (key === 'm' && !event.repeat) {
        event.preventDefault(); actions.current.toggleSound();
      } else if (key === 'f' && !event.repeat) {
        event.preventDefault(); void actions.current.toggleFullscreen();
      }
    };
    const onVisibility = () => {
      if (document.hidden) engineRef.current?.pause();
    };
    const onBlur = () => { engineRef.current?.pause(); };
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      if (toastTimeout.current) clearTimeout(toastTimeout.current);
    };
  }, []);

  const modeLocked = game.phase === 'playing' || game.phase === 'paused' || game.phase === 'countdown';
  const pauseAvailable = modeLocked;
  const newRecord = game.score > game.recordToBeat;
  const nextMilestone = milestones.find((milestone) => game.eaten < milestone.at);
  const goalScore = (Math.floor(Math.max(game.score, save.best) / 50) + 1) * 50;
  const goalProgress = (game.score % 50) / 50 * 100;
  const pauseLabel = game.phase === 'paused' ? 'Devam et' : 'Duraklat';

  return <div className="app-shell">
    <div className="ambient-light ambient-light-one" aria-hidden="true" />
    <div className="ambient-light ambient-light-two" aria-hidden="true" />
    <header className="site-header">
      <button className="brand" onClick={goToGame} aria-label="Yankı, oyun alanına git">
        <SnakeMark className="brand-mark" />
        <span className="brand-word">YANKI<span className="brand-period">.</span></span>
        <span className="brand-divider" />
        <span className="brand-tagline">KÜÇÜK BİR YILAN.<br />BÜYÜK BİR İZ.</span>
      </button>
      <nav className="header-nav" aria-label="Ana menü">
        <button className={`nav-link ${!modal ? 'active' : ''}`} onClick={goToGame}><span className="nav-dot" />Oyun</button>
        <button className={`nav-link ${modal === 'records' ? 'active' : ''}`} onClick={() => openModal('records')}>Rekorlar</button>
        <button className={`nav-link ${modal === 'help' ? 'active' : ''}`} onClick={() => openModal('help')}>Nasıl oynanır <Icon name="diagonal" size={13} /></button>
      </nav>
      <div className="header-actions">
        <button className={`sound-toggle ${save.sound ? '' : 'is-muted'}`} onClick={toggleSound} aria-pressed={save.sound} aria-label={`${save.sound ? 'Sesi kapat' : 'Sesi aç'} (M)`} title="Ses aç / kapat (M)">
          <Icon name={save.sound ? 'sound' : 'muted'} size={18} /><span>{save.sound ? 'SES AÇIK' : 'SES KAPALI'}</span>
        </button>
        <span className="action-divider" />
        <button className="icon-button fullscreen-button" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? 'Tam ekrandan çık (F)' : 'Tam ekran (F)'} title="Tam ekran (F)"><Icon name={fullscreen ? 'minimize' : 'fullscreen'} size={18} /></button>
      </div>
    </header>

    <main className="game-layout">
      <aside className="left-rail" aria-label="Skor ve oyun modu">
        <div className="story-block">
          <div className="eyebrow story-eyebrow"><span className="short-line" /> KLASİK RUH. YENİ BİR YÖRÜNGE.</div>
          <h1>Bir iz <br className="desktop-break" />bırak<span>.</span></h1>
          <p>Küçük bir yılan.<br />Sonsuz olasılık.</p>
        </div>
        <div className="score-block">
          <div className="score-heading"><span className="eyebrow">SKORUN</span><SeedMark size={13} /></div>
          <div className={`score-value ${game.score >= 1000 ? 'small-score' : ''}`} key={game.score}>{formatScore(game.score)}</div>
          <div className="personal-best"><Icon name="trophy" size={16} /><span>EN İYİ</span><strong>{formatScore(save.best)}</strong></div>
        </div>
        <div className="mode-block">
          <div className="eyebrow rail-label">YOLCULUĞUN</div>
          <div className="mode-switch" role="group" aria-label="Oyun modu">
            <button className={game.mode === 'classic' ? 'selected' : ''} onClick={() => prepareMode('classic')} disabled={modeLocked} aria-pressed={game.mode === 'classic'} title={modeLocked ? 'Yolculuk sırasında mod değiştirilemez' : 'Duvarlara ve kendi izine dikkat et'}>Klasik</button>
            <button className={game.mode === 'endless' ? 'selected' : ''} onClick={() => prepareMode('endless')} disabled={modeLocked} aria-pressed={game.mode === 'endless'} title={modeLocked ? 'Yolculuk sırasında mod değiştirilemez' : 'Kenarlardan geç, kendi izine dikkat et'}><Icon name="orbit" size={14} />Sonsuz</button>
          </div>
          <p className="mode-description">{game.mode === 'classic' ? 'Duvarlara ve kendi izine dikkat et.' : 'Kenarlardan geç. Kendi izine dikkat et.'}</p>
        </div>
        <div className="rhythm-block">
          <div className="rhythm-heading"><span className="eyebrow">RİTİM</span><span className="rhythm-level">{String(game.level).padStart(2, '0')}</span></div>
          <div className="rhythm-bars" aria-label={`Ritim seviyesi ${game.level}`}>{Array.from({ length: 5 }, (_, index) => <span key={index} className={index < game.level ? 'lit' : ''} />)}</div>
          <div className="rhythm-name">{RHYTHMS[Math.min(game.level - 1, RHYTHMS.length - 1)]}</div>
          <p>{game.level === 1 ? 'Her 5 kıvılcımda biraz daha hızlan.' : 'Akış hızlanıyor. Senin ritmin nasıl?'}</p>
        </div>
      </aside>

      <section className="arena-shell" aria-label="Yankı oyunu">
        <div className="arena-heading">
          <div className="field-name"><Icon name="orbit" size={17} /><span>GECE BAHÇESİ</span></div>
          <div className={`game-status status-${game.phase}`}><span className="status-dot" /><span>{statusText[game.phase]}</span></div>
        </div>
        <div className={`arena arena-${game.phase}`}>
          <GameCanvas engineRef={engineRef} rendererRef={rendererRef} canvasRef={canvasRef} onState={setGame} onEvent={(event) => gameEventRef.current(event)} onSwipe={handleDirection} score={game.score} />
          <div className="field-corner field-corner-top" aria-hidden="true"><span />01</div>
          <div className="field-corner field-corner-bottom" aria-hidden="true"><span /> İZİNİ SÜR</div>

          {game.phase === 'ready' && <div className="game-overlay ready-overlay">
            <div className="overlay-content intro-content">
              <div className="overlay-eyebrow"><SeedMark size={12} /> KENDİ RİTMİNİ BUL</div>
              <h2>Akışa gir<span>.</span></h2>
              <p>Kıvılcımları topla. Uza.<br />Kendi izine dikkat et.</p>
              <div className="intro-key-hint"><Icon name="keyboard" size={14} /><span>Ok tuşları veya <b>WASD</b> ile yön ver.</span></div>
              <button className="primary-button start-button" onClick={() => begin()}><Icon name="play" size={17} /> Yolculuğa başla <Icon name="arrowRight" size={19} /></button>
              <div className="enter-hint"><span>veya</span><kbd>ENTER</kbd><span>tuşuna bas</span></div>
            </div>
          </div>}

          {game.phase === 'countdown' && <div className="game-overlay countdown-overlay">
            <div className="countdown-content"><span className="overlay-eyebrow">HAZIR OL</span><div className="countdown-number" key={Math.ceil(game.countdown / 0.6)}>{Math.max(1, Math.ceil(game.countdown / 0.6))}</div><p>Ok tuşları veya WASD ile yön ver.</p></div>
          </div>}

          {game.phase === 'paused' && <div className="game-overlay pause-overlay">
            <div className="overlay-content"><div className="overlay-eyebrow"><Icon name="pause" size={14} /> KÜÇÜK BİR MOLA</div><h2>Ritmini kaybetme<span>.</span></h2><p>Yörüngen burada seni bekliyor.<br />Hazır olduğunda kaldığın yerden devam et.</p><button className="primary-button" onClick={togglePause}><Icon name="play" size={17} /> Devam et <Icon name="arrowRight" size={18} /></button><button className="text-button pause-restart" onClick={() => begin()}><Icon name="restart" size={14} /> Baştan başla <kbd>R</kbd></button><div className="enter-hint"><kbd>BOŞLUK</kbd><span>veya</span><kbd>ENTER</kbd></div></div>
          </div>}

          {(game.phase === 'over' || game.phase === 'won') && <div className="game-overlay result-overlay">
            <div className="overlay-content result-content">
              <div className={`overlay-eyebrow ${newRecord ? 'record-eyebrow' : ''}`}><SeedMark size={13} />{game.phase === 'won' ? 'GECE BAHÇESİ TAMAMLANDI' : newRecord ? 'YENİ BİR REKOR' : 'YOLCULUK TAMAMLANDI'}</div>
              <h2>{game.phase === 'won' ? 'Yörünge senin' : 'İzin güzeldi'}<span>.</span></h2>
              <p>{game.phase === 'won' ? 'Bütün alana izin bıraktın. Şimdi bir kez daha.' : game.deathReason === 'wall' ? 'Duvara geldin. Bir sonraki adım, yeni bir başlangıç.' : 'Kendi izine dokundun. Bir sonraki yolculuk senin.'}</p>
              <div className="result-stats"><div className="result-score"><span>SKORUN</span><strong>{formatScore(game.score)}</strong></div><span className="result-divider" /><div className={`result-record ${newRecord ? 'is-record' : ''}`}><Icon name="trophy" size={23} /><div><span>{newRecord ? 'YENİ REKOR' : 'EN İYİ İZİN'}</span><strong>{formatScore(save.best)}</strong></div></div></div>
              <button className="primary-button restart-button" onClick={() => begin()}><Icon name="restart" size={18} /> Bir daha oyna <kbd>R</kbd></button>
              <div className="enter-hint"><span>veya</span><kbd>ENTER</kbd><span>tuşuna bas</span></div>
            </div>
          </div>}

          {toast && game.phase === 'playing' && <div className="arena-toast" key={toast.id} role="status"><span className="toast-mark"><SeedMark size={20} /></span><div><strong>{toast.title}</strong><span>{toast.detail}</span></div><Icon name="spark" size={15} /></div>}
        </div>
        <div className="arena-footer">
          <div className="field-legend"><span><i className="snake-legend" />Sen</span><span><SeedMark size={13} />Kıvılcım</span></div>
          <div className="run-time"><Icon name="clock" size={13} /><span>{formatTime(game.elapsed)}</span></div>
          <button className="pause-control" onClick={togglePause} disabled={!pauseAvailable}><Icon name={game.phase === 'paused' ? 'play' : 'pause'} size={14} /><span>{pauseLabel}</span><kbd>BOŞLUK</kbd></button>
        </div>
        <div className="mobile-game-hint"><Icon name="orbit" size={13} /> Yön vermek için oyun alanında kaydır.</div>
        <span className="sr-only" aria-live="polite">{statusText[game.phase]}. Skor {game.score}.</span>
      </section>

      <aside className="right-rail" aria-label="Kontroller ve yolculuk">
        <section className="controls-section">
          <button className="eyebrow help-heading" onClick={() => openModal('help')}>KONTROLLER <Icon name="info" size={14} /></button>
          <div className="direction-pad" aria-label="Yön tuşları">
            <button className={`direction-key key-up ${(game.phase === 'playing' || game.phase === 'countdown') && game.direction === 'up' ? 'direction-active' : ''}`} aria-label="Yukarı git (W / yukarı ok)" onClick={() => handleDirection('up')}><Icon name="arrowUp" size={20} /></button>
            <button className={`direction-key key-left ${(game.phase === 'playing' || game.phase === 'countdown') && game.direction === 'left' ? 'direction-active' : ''}`} aria-label="Sola git (A / sol ok)" onClick={() => handleDirection('left')}><Icon name="arrowLeft" size={20} /></button>
            <button className={`direction-key key-down ${(game.phase === 'playing' || game.phase === 'countdown') && game.direction === 'down' ? 'direction-active' : ''}`} aria-label="Aşağı git (S / aşağı ok)" onClick={() => handleDirection('down')}><Icon name="arrowDown" size={20} /></button>
            <button className={`direction-key key-right ${(game.phase === 'playing' || game.phase === 'countdown') && game.direction === 'right' ? 'direction-active' : ''}`} aria-label="Sağa git (D / sağ ok)" onClick={() => handleDirection('right')}><Icon name="arrowRight" size={20} /></button>
          </div>
          <div className="control-description"><strong>Yön ver</strong><span>Ok tuşları veya <b>WASD</b></span></div>
          <div className="shortcut-row"><kbd className="space-key">BOŞLUK</kbd><span>Mola ver</span></div>
          <div className="shortcut-row"><kbd>R</kbd><span>Yeniden başla</span></div>
        </section>
        <div className="rail-divider" />
        <section className="seed-section">
          <div className="eyebrow">KÜÇÜK BİR KIVILCIM</div>
          <div className="seed-description"><div className="seed-emblem"><SeedMark size={29} /></div><p>Her yem <strong>10 puan.</strong><br />Her beş yemde bir<br /><strong>yeni bir ritim.</strong></p></div>
        </section>
        <div className="rail-divider journey-divider" />
        <section className="journey-section">
          <div className="journey-heading"><span className="eyebrow">YOLCULUĞUN</span><span>{Math.min(game.eaten, 15)} / 15</span></div>
          <div className="milestones">{milestones.map((milestone, index) => {
            const achieved = game.eaten >= milestone.at;
            const active = nextMilestone?.at === milestone.at;
            return <div className={`milestone ${achieved ? 'achieved' : ''} ${active ? 'current' : ''}`} key={milestone.at}><span className="milestone-number">{achieved ? <Icon name="check" size={13} /> : String(index + 1).padStart(2, '0')}</span><div><strong>{milestone.title}</strong><span>{achieved ? milestone.caption : `${String(milestone.at).padStart(2, '0')} kıvılcım`}</span></div>{active && <span className="milestone-active-dot" />}</div>;
          })}</div>
          <div className="next-goal"><div><span>BİR SONRAKİ HEDEF</span><Icon name="diagonal" size={14} /></div><div className="goal-value"><strong>{formatScore(goalScore)}</strong><span>puan</span></div><div className="goal-track"><span style={{ width: `${goalProgress}%` }} /></div></div>
        </section>
      </aside>
    </main>

    <footer className="site-footer">
      <div className="footer-signal"><span className="signal-bars" aria-hidden="true"><i /><i /><i /></span> BİR KIVILCIMLA BAŞLAR.</div>
      <div className="footer-keyboard"><span><kbd>↑ ↓ ← →</kbd> / <kbd>WASD</kbd> Hareket</span><i /><span><kbd>BOŞLUK</kbd> Mola</span><i /><span><kbd>R</kbd> Yeniden</span></div>
      <div className="footer-signature">ACELE ETME. RİTMİNİ BUL.<SeedMark size={12} /></div>
    </footer>

    {modal && <GameDialog type={modal} save={save} onClose={closeModal} onPlay={playFromModal} />}
  </div>;
}
