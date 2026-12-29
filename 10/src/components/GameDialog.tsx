import { useEffect, useRef } from 'react';
import { Icon, SeedMark, SnakeMark } from './Icons';
import { formatScore, formatTime, type SaveData } from '../game/storage';

interface GameDialogProps {
  type: 'help' | 'records';
  save: SaveData;
  onClose: () => void;
  onPlay: () => void;
}

function GardenIllustration() {
  return <svg className="garden-illustration" viewBox="0 0 460 125" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="snake-illustration" x1="65" y1="85" x2="320" y2="60" gradientUnits="userSpaceOnUse">
        <stop stopColor="#9672bc" /><stop offset="1" stopColor="#dcc7f2" />
      </linearGradient>
      <radialGradient id="seed-illustration"><stop stopColor="#f6a16e" stopOpacity=".3" /><stop offset="1" stopColor="#f6a16e" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="232" cy="63" rx="166" ry="50" stroke="#b49bc9" strokeOpacity=".13" strokeDasharray="2 6" />
    <path d="M45 103h27m-13-13v26M393 20h12m-6-6v12" stroke="#a58abd" strokeOpacity=".3" />
    <path d="M93 86c-23-30 19-52 40-24 17 23 29 42 52 19 16-16 3-39 25-43 24-4 28 33 48 29 12-2 19-12 26-18" stroke="#6d507e" strokeWidth="22" strokeLinecap="round" />
    <path d="M93 86c-23-30 19-52 40-24 17 23 29 42 52 19 16-16 3-39 25-43 24-4 28 33 48 29 12-2 19-12 26-18" stroke="url(#snake-illustration)" strokeWidth="18" strokeLinecap="round" />
    <path d="M89 78c-12-23 18-38 33-17 17 23 31 37 51 15 13-15 7-33 26-35 19-2 23 27 42 27" stroke="#eedbfc" strokeWidth="2" strokeLinecap="round" strokeOpacity=".5" />
    <ellipse cx="292" cy="45" rx="16" ry="13" transform="rotate(-25 292 45)" fill="#e4cef5" />
    <ellipse cx="295" cy="40" rx="2.5" ry="3" fill="#2d213a" /><ellipse cx="301" cy="45" rx="2.5" ry="3" fill="#2d213a" />
    <path d="m305 43 9-4 4 1m-4-1 3-4" stroke="#edb3c3" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="372" cy="52" r="38" fill="url(#seed-illustration)" />
    <path d="m372 30 5 17 17 5-17 5-5 17-5-17-17-5 17-5z" fill="#f5a16f" />
    <path d="M372 35v34m-17-17h34" stroke="#ffddad" strokeOpacity=".5" />
    <circle cx="357" cy="24" r="2" fill="#f5a16f" opacity=".5" /><circle cx="389" cy="81" r="1.5" fill="#f5a16f" opacity=".6" />
    <circle cx="175" cy="23" r="2" fill="#c4a1df" opacity=".5" /><circle cx="52" cy="47" r="1.5" fill="#c4a1df" opacity=".5" />
  </svg>;
}

export default function GameDialog({ type, save, onClose, onPlay }: GameDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key === 'Tab') {
        const focusable = panelRef.current?.querySelectorAll<HTMLElement>('button, a, [tabindex="0"]');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);

  return <div className="modal-backdrop" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={`game-dialog ${type === 'records' ? 'records-dialog' : ''}`} ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <button className="dialog-close icon-button" aria-label="Pencereyi kapat" onClick={onClose}><Icon name="close" /></button>
      {type === 'help' ? <>
        <div className="eyebrow dialog-eyebrow"><span className="small-dot" /> NASIL OYNANIR</div>
        <h2 id="dialog-title">Basit kurallar.<br /><span>Senin yörüngen.</span></h2>
        <GardenIllustration />
        <div className="help-rules">
          <div><span className="rule-number">01</span><p><strong>Kıvılcımları topla.</strong> Her yem 10 puan ve bir boy demek.</p></div>
          <div><span className="rule-number">02</span><p><strong>Kendi izine dikkat et.</strong> Klasikte duvarlar da sınırdır; Sonsuzda kenarlar birbirine bağlanır.</p></div>
          <div><span className="rule-number">03</span><p><strong>Akışı yakala.</strong> Her beş kıvılcımda ritim hızlanır. Rekorunu aşabildiğin kadar aş.</p></div>
        </div>
        <div className="help-controls">
          <div><span><kbd>↑ ↓ ← →</kbd><small>veya</small><kbd>W A S D</kbd></span><strong>Yön ver</strong></div>
          <div><kbd>BOŞLUK</kbd><strong>Mola / devam</strong></div>
          <div><kbd>R</kbd><strong>Yeniden başla</strong></div>
          <div><kbd>ENTER</kbd><strong>Başla / devam et</strong></div>
        </div>
        <p className="touch-help"><Icon name="orbit" size={17} /> Dokunmatik ekranda yön vermek için oyun alanında kaydır.</p>
        <button className="primary-button dialog-play" onClick={onPlay}><Icon name="play" size={17} /> Anladım, oynayalım <Icon name="arrowRight" size={19} /></button>
        <div className="dialog-footnote"><span>M · Ses aç / kapat</span><span>F · Tam ekran</span></div>
      </> : <>
        <div className="eyebrow dialog-eyebrow"><span className="small-dot" /> BU CİHAZDAKİ İZLER</div>
        <h2 id="dialog-title">En iyi <span>yankıların.</span></h2>
        <div className="records-best"><div><Icon name="trophy" size={23} /><span>KİŞİSEL REKOR</span></div><strong>{formatScore(save.best)}</strong><p>Her yeni yem, yeni bir ihtimal.</p></div>
        {save.runs.length ? <div className="record-list">
          <div className="record-list-heading"><span>YOLCULUK</span><span>SKOR</span></div>
          {save.runs.map((run, index) => <div className="record-row" key={run.id}>
            <span className={`record-rank ${index === 0 ? 'first' : ''}`}>{String(index + 1).padStart(2, '0')}</span>
            <div className="record-description"><strong>{run.mode === 'classic' ? 'Klasik' : 'Sonsuz'} yörünge</strong><span>{run.eaten} kıvılcım · {formatTime(run.seconds)}</span></div>
            <span className="record-date">{new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(run.date))}</span>
            <strong className="record-score">{formatScore(run.score)}</strong>
          </div>)}
        </div> : <div className="empty-records"><div className="empty-records-mark"><SnakeMark /><SeedMark size={18} /></div><h3>İlk izini sen bırak.</h3><p>Bir yolculuğa çık.<br />En iyi koşuların burada birikir.</p></div>}
        <button className="primary-button dialog-play" onClick={onPlay}><Icon name="play" size={17} /> Yolculuğa başla <Icon name="arrowRight" size={19} /></button>
        <div className="dialog-footnote"><Icon name="check" size={13} /> Rekorların yalnızca bu tarayıcıda saklanır.</div>
      </>}
    </div>
  </div>;
}
