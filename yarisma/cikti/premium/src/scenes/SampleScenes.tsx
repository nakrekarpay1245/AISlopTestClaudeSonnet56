import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {HtmlInCanvasMotionBlur} from '@remotion/motion-blur';
import {evolvePath, getLength, getPointAtLength} from '@remotion/paths';
import {Background} from '../components/Background';
import {PremiumCard} from '../components/PremiumCard';
import {Waveform} from '../components/Waveform';
import {COLORS, EASE} from '../theme';
import {GAMES, Game} from '../data/games';
import {SpaceGallery} from './SpaceGallery';

const Eyebrow: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = COLORS.cyan}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, color, fontSize: 13, fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase'}}>
    <span style={{width: 28, height: 2, background: color, display: 'inline-block'}} />
    {children}
  </div>
);

const BottomMeta: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: 'absolute', left: 64, right: 64, bottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: COLORS.muted, fontSize: 12, letterSpacing: 1.5}}>
    {children}
  </div>
);

const BOARD_PATH = 'M 56 268 H 140 V 132 H 260 V 224 H 380 V 92 H 526';

const SnakeBoard: React.FC<{progress: number; accent?: string}> = ({progress, accent = COLORS.cyan}) => {
  const frame = useCurrentFrame();
  const length = getLength(BOARD_PATH);
  const draw = evolvePath(progress, BOARD_PATH);
  const point = getPointAtLength(BOARD_PATH, length * progress);
  return (
    <svg width="100%" height="100%" viewBox="0 0 600 360" style={{display: 'block'}}>
      <rect x={1} y={1} width={598} height={358} rx={22} fill="#050d19" stroke={`${accent}44`} strokeWidth={2} />
      {Array.from({length: 13}, (_, i) => <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={360} stroke={`${accent}12`} strokeWidth={1} />)}
      {Array.from({length: 8}, (_, i) => <line key={`h${i}`} x1={0} y1={i * 50} x2={600} y2={i * 50} stroke={`${accent}12`} strokeWidth={1} />)}
      <rect x={300 + Math.sin(frame / 20) * 280} y={0} width={3} height={360} fill={accent} opacity={0.22} />
      <text x={24} y={34} fill={COLORS.muted} fontSize={13} fontFamily="Inter, sans-serif" letterSpacing={2}>SKOR 08</text>
      <text x={576} y={34} textAnchor="end" fill={COLORS.muted} fontSize={12} fontFamily="Inter, sans-serif" letterSpacing={1.5}>BOT KAYDI</text>
      <path d={BOARD_PATH} fill="none" stroke={`${accent}18`} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
      <path d={BOARD_PATH} fill="none" stroke={accent} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" {...draw} />
      <path d={BOARD_PATH} fill="none" stroke="#e6fbff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" {...draw} strokeDasharray="2 22" />
      <circle cx={526} cy={66} r={13 + Math.sin(frame * 0.18) * 1.5} fill={COLORS.gold} />
      <circle cx={526} cy={66} r={22 + Math.sin(frame * 0.12) * 3} fill="none" stroke={COLORS.gold} strokeOpacity={0.22} strokeWidth={2} />
      {point ? <circle cx={point.x} cy={point.y} r={12} fill={accent} stroke="#e6fbff" strokeWidth={3} /> : null}
    </svg>
  );
};

const BlurBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 149], [-30, 170], {extrapolateRight: 'clamp', easing: EASE.inOutCubic});
  return (
    <div style={{position: 'absolute', right: 64, top: 54, width: 420, height: 76}}>
      <HtmlInCanvasMotionBlur width={420} height={76} samples={4} shutterAngle={90}>
        <div style={{width: 420, height: 76, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateX(${x}px)`, border: `1px solid ${COLORS.cyan}66`, borderRadius: 16, color: COLORS.cyan, background: 'rgba(7,16,31,.88)', fontSize: 13, letterSpacing: 2, fontWeight: 700}}>
          AYNI PROMPT / 10 MODEL
        </div>
      </HtmlInCanvasMotionBlur>
    </div>
  );
};

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: 28});
  const pathProgress = interpolate(frame, [0, 145], [0, 1], {extrapolateRight: 'clamp', easing: EASE.outExpo});
  return (
    <Background>
      <BlurBadge />
      <div style={{position: 'absolute', left: 64, top: 126, width: 660, transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`}}>
        <Eyebrow>Kör jüri · 100 puan</Eyebrow>
        <div style={{fontSize: 76, lineHeight: 1.02, letterSpacing: '-.055em', fontWeight: 900, color: COLORS.text, marginTop: 26}}>
          10 MODEL.<br /><span style={{color: COLORS.cyan}}>TEK PROMPT.</span>
        </div>
        <div style={{marginTop: 24, color: COLORS.muted, fontSize: 21, lineHeight: 1.45}}>
          Modern Nokia 3310 Snake<br />Aynı promptla klasik snake oyunu yaptırdım.
        </div>
      </div>
      <div style={{position: 'absolute', right: 64, top: 174, width: 450, height: 270, borderRadius: 24, overflow: 'hidden', boxShadow: '0 24px 70px rgba(0,0,0,.35)'}}>
        <SnakeBoard progress={pathProgress} />
      </div>
      <div style={{position: 'absolute', left: 64, bottom: 92, display: 'flex', gap: 9}}>
        {GAMES.map((game) => <span key={game.number} style={{width: 34, height: 5, borderRadius: 4, background: game.number <= Math.ceil((frame / 150) * 10) ? COLORS.cyan : `${COLORS.cyan}22`}} />)}
      </div>
      <BottomMeta><Waveform /><span>01 / 06 · GİRİŞ</span></BottomMeta>
    </Background>
  );
};

export const PromptScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const progress = interpolate(frame, [0, 260], [0, 1], {extrapolateRight: 'clamp', easing: EASE.inOutQuint});
  const cardEnter = spring({frame, fps, config: {damping: 200}, durationInFrames: 32});
  const steps = [
    {at: 18, title: 'YÖNLENDİR', text: 'Yılanı yönlendir.'},
    {at: 72, title: 'YEM YE', text: 'Yemeğe ulaş, uzamaya devam et.'},
    {at: 138, title: 'KENDİ FİKRİNİ KAT', text: 'Aynı başlangıç. Farklı bir dünya.'},
  ];
  return (
    <Background accent={COLORS.gold}>
      <div style={{position: 'absolute', left: 64, top: 70}}><Eyebrow color={COLORS.gold}>Aynı prompt</Eyebrow></div>
      <div style={{position: 'absolute', left: 64, top: 142, width: 610, height: 360, borderRadius: 24, overflow: 'hidden'}}>
        <SnakeBoard progress={progress} accent={COLORS.gold} />
      </div>
      <div style={{position: 'absolute', right: 64, top: 142, width: 480}}>
        <PremiumCard delay={8} accent={COLORS.gold} style={{padding: '28px 30px', minHeight: 360, transform: `translateY(${interpolate(cardEnter, [0, 1], [24, 0]) + Math.sin(frame / 22) * 5}px)`}}>
          <div style={{color: COLORS.gold, fontSize: 13, letterSpacing: 2, fontWeight: 700, marginBottom: 24}}>TEK GÖREV / ORTAK KURALLAR</div>
          <div style={{color: COLORS.text, fontSize: 25, lineHeight: 1.5, fontWeight: 700}}>
            Yılanı yönlendir.<br />Yem ye. Büyürken hayatta kal.<br />Kendi fikrini kat.
          </div>
          <div style={{marginTop: 28, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,.12)', color: COLORS.muted, fontSize: 16, lineHeight: 1.6}}>
            Ekstra ipucu yok. Torpil yok.<br />Sadece aynı başlangıç noktası.
          </div>
        </PremiumCard>
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, bottom: 76, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14}}>
        {steps.map((step, i) => {
          const opacity = interpolate(frame, [step.at, step.at + 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.outExpo});
          return <div key={step.title} style={{opacity, transform: `translateY(${interpolate(opacity, [0, 1], [14, 0])}px)`, padding: '14px 18px', borderLeft: `2px solid ${i === 2 ? COLORS.gold : COLORS.cyan}`}}><div style={{fontSize: 12, letterSpacing: 1.8, color: i === 2 ? COLORS.gold : COLORS.cyan, fontWeight: 700}}>{step.title}</div><div style={{fontSize: 15, color: COLORS.muted, marginTop: 7}}>{step.text}</div></div>;
        })}
      </div>
      <BottomMeta><Waveform /><span>02 / 06 · PROMPT</span></BottomMeta>
    </Background>
  );
};

const AnonymousCard: React.FC<{game: Game; index: number; compact?: boolean}> = ({game, index, compact = false}) => {
  const frame = useCurrentFrame();
  const floatY = Math.sin(frame / 18 + index * 0.7) * 2;
  return (
    <div style={{transform: `translateY(${floatY}px)`}}>
      <PremiumCard delay={index * 2} accent={index % 3 === 0 ? COLORS.gold : COLORS.cyan} style={{height: compact ? 154 : 174, padding: 10, overflow: 'hidden'}}>
    <div style={{position: 'relative', height: '100%', overflow: 'hidden', borderRadius: 14, background: COLORS.inkDeep}}>
      <Img src={staticFile(game.thumb)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(.72) contrast(1.08)', opacity: 0.72}} />
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,9,20,.18), rgba(4,9,20,.88))'}} />
      <div style={{position: 'absolute', left: 12, top: 10, color: COLORS.text, fontSize: compact ? 25 : 29, fontWeight: 900}}>{String(game.number).padStart(2, '0')}</div>
      <div style={{position: 'absolute', left: 12, bottom: 10, color: COLORS.cyan, fontSize: 10, letterSpacing: 1.4}}>KAYIT / AD GİZLİ</div>
      <div style={{position: 'absolute', right: 12, bottom: 4, color: `${COLORS.text}55`, fontSize: 42, fontWeight: 900}}>?</div>
    </div>
      </PremiumCard>
    </div>
  );
};

export const BlindCardsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: 28});
  return (
    <Background accent={COLORS.violet}>
      <div style={{position: 'absolute', top: 58, left: 64, right: 64, textAlign: 'center'}}>
        <Eyebrow color={COLORS.violet}>Kör jüri kuralı</Eyebrow>
        <div style={{fontSize: 58, fontWeight: 900, letterSpacing: '-.045em', color: COLORS.text, marginTop: 16, transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`}}>
          HANGİ OYUN? <span style={{color: COLORS.cyan}}>HANGİ MODEL?</span>
        </div>
        <div style={{fontSize: 20, color: COLORS.muted, marginTop: 12}}>İsimleri bilmiyorum. Önce oyunları izleyeceğiz.</div>
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, top: 222, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14}}>
        {GAMES.map((game, i) => <AnonymousCard key={game.number} game={game} index={i} compact />)}
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, bottom: 72, textAlign: 'center', color: COLORS.muted, fontSize: 16}}>On kayıt · On farklı yorum · Adlar kapalı</div>
      <BottomMeta><Waveform /><span>03 / 06 · KÖR BAŞLANGIÇ</span></BottomMeta>
    </Background>
  );
};

export const SampleGalleryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.min(GAMES.length - 1, Math.floor(frame / 21));
  const activeGame = GAMES[active];
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.inkDeep, fontFamily: 'Inter, sans-serif'}}>
      <SpaceGallery activeIndex={active} />
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,9,20,.82) 0%, transparent 28%, transparent 68%, rgba(4,9,20,.82) 100%)', pointerEvents: 'none'}} />
      <div style={{position: 'absolute', left: 64, top: 54}}>
        <Eyebrow>On farklı yorum</Eyebrow>
        <div style={{fontSize: 54, fontWeight: 900, letterSpacing: '-.045em', color: COLORS.text, marginTop: 16}}>OYUN GALAKSİSİ.</div>
        <div style={{fontSize: 18, color: COLORS.muted, marginTop: 10}}>İsimler henüz kapalı.</div>
      </div>
      <div style={{position: 'absolute', left: 64, bottom: 82, display: 'flex', alignItems: 'center', gap: 16}}>
        <div style={{width: 46, height: 46, borderRadius: 12, border: `1px solid ${COLORS.cyan}66`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: COLORS.cyan, fontSize: 22, fontWeight: 900}}>{String(activeGame.number).padStart(2, '0')}</div>
        <div><div style={{color: COLORS.text, fontSize: 18, fontWeight: 700}}>KAYIT {String(activeGame.number).padStart(2, '0')} / 10</div><div style={{color: COLORS.muted, fontSize: 13, marginTop: 5}}>Oyun görüntüsü · model adı gizli</div></div>
      </div>
      <BottomMeta><Waveform /><span>04 / 06 · GALERİ</span></BottomMeta>
    </AbsoluteFill>
  );
};

export const FinalBlindScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18}, durationInFrames: 28});
  const titleOpacity = interpolate(frame, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.outBack});
  return (
    <Background accent={COLORS.gold}>
      <div style={{position: 'absolute', top: 58, left: 64, right: 64, textAlign: 'center'}}>
        <Eyebrow color={COLORS.gold}>Son kontrol</Eyebrow>
        <div style={{opacity: titleOpacity, transform: `scale(${interpolate(enter, [0, 1], [0.82, 1])})`, marginTop: 18}}>
          <div style={{fontSize: 68, fontWeight: 900, letterSpacing: '-.05em', color: COLORS.text}}>İSİMLER <span style={{color: COLORS.cyan}}>KAPALI.</span></div>
          <div style={{fontSize: 21, color: COLORS.muted, marginTop: 14}}>Önce oynayacağız, sonra puanlayacağız.</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 164, right: 164, top: 270, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, opacity: interpolate(frame, [0, 24], [0.35, 0.72], {extrapolateRight: 'clamp'})}}>
        {GAMES.map((game, i) => <AnonymousCard key={game.number} game={game} index={i} compact />)}
      </div>
      <BottomMeta><Waveform /><span>05 / 06 · İSİMLER KAPALI</span></BottomMeta>
    </Background>
  );
};
