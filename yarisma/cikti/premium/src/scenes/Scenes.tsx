import React from 'react';
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {HtmlInCanvasMotionBlur} from '@remotion/motion-blur';
import {evolvePath} from '@remotion/paths';
import {Background} from '../components/Background';
import {PathSnake} from '../components/PathSnake';
import {PremiumCard} from '../components/PremiumCard';
import {SafeText} from '../components/SafeText';
import {ScoreRing} from '../components/ScoreRing';
import {Waveform} from '../components/Waveform';
import {COLORS, EASE} from '../theme';
import {GAMES} from '../data/games';

const Eyebrow: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = COLORS.cyan}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, color, fontSize: 14, fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase'}}>
    <span style={{width: 28, height: 2, background: color, display: 'inline-block'}} />
    {children}
  </div>
);

const BottomMeta: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: 'absolute', left: 64, right: 64, bottom: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: COLORS.muted, fontSize: 13, letterSpacing: 1.5}}>
    {children}
  </div>
);

const BlurBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 120], [-30, 170], {extrapolateRight: 'clamp', easing: EASE.inOutCubic});
  return (
    <div style={{position: 'absolute', right: 64, top: 54, width: 420, height: 82}}>
      <HtmlInCanvasMotionBlur width={420} height={82} samples={4} shutterAngle={90}>
        <div style={{width: 420, height: 82, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateX(${x}px)`, border: `1px solid ${COLORS.cyan}66`, borderRadius: 18, color: COLORS.cyan, background: 'rgba(7,16,31,.82)', fontSize: 14, letterSpacing: 2, fontWeight: 700}}>
          SPRING / CARD / 01
        </div>
      </HtmlInCanvasMotionBlur>
    </div>
  );
};

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const pathProgress = interpolate(frame, [0, 125], [0, 1], {extrapolateRight: 'clamp', easing: EASE.outExpo});
  return (
    <Background>
      <BlurBadge />
      <div style={{position: 'absolute', left: 64, top: 142, width: 720}}>
        <Eyebrow>Kör jüri · aynı görev</Eyebrow>
        <SafeText text={'AYNI GÖREV.\nON FARKLI YORUM.'} maxWidth={720} maxLines={2} maxFontSize={76} style={{marginTop: 28}} />
        <div style={{marginTop: 26, color: COLORS.muted, fontSize: 23, lineHeight: 1.45, maxWidth: 580}}>
          Yılanı yönlendir, yemeğe ulaş, uzamaya devam et.<br />Şimdi her modelin yorumunu izliyoruz.
        </div>
        <div style={{marginTop: 22, transform: 'scale(.82)', transformOrigin: 'left center'}}>
          <PathSnake progress={pathProgress} width={720} height={330} />
        </div>
      </div>
      <div style={{position: 'absolute', right: 64, top: 174, width: 350, display: 'flex', flexDirection: 'column', gap: 18}}>
        {[
          ['01', 'KOD', 'Aynı prompt, farklı mimari'],
          ['02', 'TASARIM', 'Her dünya kendine has'],
          ['03', 'OYNAM', 'Bot oynuyor, hata oyunu değil'],
        ].map(([number, title, subtitle], i) => (
          <PremiumCard key={number} delay={i * 8} style={{padding: '22px 24px'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
              <div style={{fontSize: 14, color: COLORS.cyan, fontWeight: 900}}>{number}</div>
              <div>
                <div style={{fontSize: 25, fontWeight: 900, color: COLORS.text, letterSpacing: '-.02em'}}>{title}</div>
                <div style={{fontSize: 15, color: COLORS.muted, marginTop: 6}}>{subtitle}</div>
              </div>
            </div>
          </PremiumCard>
        ))}
      </div>
      <BottomMeta><Waveform /><span>01 / 08 · GİRİŞ</span></BottomMeta>
    </Background>
  );
};

const PromptCard: React.FC = () => {
  const frame = useCurrentFrame();
  const cursorOpacity = interpolate(frame % 30, [0, 14, 15, 29], [1, 1, 0.25, 0.25]);
  return (
    <PremiumCard delay={8} accent={COLORS.gold} style={{padding: '28px 30px', minHeight: 340}}>
      <div style={{color: COLORS.gold, fontSize: 14, letterSpacing: 2, fontWeight: 700, marginBottom: 24}}>PROMPT / TEK GÖREV</div>
      <div style={{color: COLORS.text, fontSize: 25, lineHeight: 1.5, fontWeight: 700}}>
        Yılanı yönlendir.<br />Yem ye. Büyürken hayatta kal.<br />Kendi fikrini kat.
      </div>
      <div style={{marginTop: 28, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,.12)', color: COLORS.muted, fontSize: 16, lineHeight: 1.6}}>
        Ekstra ipucu yok. Torpil yok.<br />Sadece aynı başlangıç noktası.
      </div>
      <span style={{display: 'inline-block', width: 10, height: 24, background: COLORS.gold, marginTop: 22, opacity: cursorOpacity}} />
    </PremiumCard>
  );
};

export const PromptScene: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, 125], [0, 1], {extrapolateRight: 'clamp', easing: EASE.inOutQuint});
  return (
    <Background accent={COLORS.gold}>
      <div style={{position: 'absolute', left: 64, top: 142, width: 570}}>
        <Eyebrow color={COLORS.gold}>aynı prompt</Eyebrow>
        <SafeText text={'TEK GÖREV.\nON FARKLI DÜNYA.'} maxWidth={570} maxLines={2} maxFontSize={66} style={{marginTop: 28}} />
        <div style={{marginTop: 28, color: COLORS.muted, fontSize: 22, lineHeight: 1.5}}>
          Model yalnızca kod yazmıyor;<br />nasıl bir oyun hissi yaratacağına da karar veriyor.
        </div>
        <div style={{marginTop: 20, transform: 'scale(.72)', transformOrigin: 'left center'}}>
          <PathSnake progress={progress} width={760} height={350} color={COLORS.gold} />
        </div>
      </div>
      <div style={{position: 'absolute', right: 64, top: 160, width: 480}}>
        <PromptCard />
      </div>
      <BottomMeta><Waveform /><span>02 / 08 · PROMPT</span></BottomMeta>
    </Background>
  );
};

export const BlindCardsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const titleProgress = interpolate(frame, [0, 24], [0, 1], {extrapolateRight: 'clamp', easing: EASE.outBack});
  return (
    <Background accent={COLORS.violet}>
      <div style={{position: 'absolute', top: 54, left: 64, right: 64, textAlign: 'center'}}>
        <Eyebrow color={COLORS.violet}>10 zip dosyası</Eyebrow>
        <div style={{fontSize: 58, fontWeight: 900, letterSpacing: '-.045em', color: COLORS.text, marginTop: 16, transform: `scale(${titleProgress})`}}>
          İSİMLER <span style={{color: COLORS.cyan}}>KAPALI.</span>
        </div>
        <div style={{fontSize: 20, color: COLORS.muted, marginTop: 12}}>Önce oynayacağız, sonra puanlayacağız.</div>
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, top: 230, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14}}>
        {GAMES.map((game, i) => (
          <PremiumCard key={game.number} delay={i * 2} accent={i % 3 === 0 ? COLORS.gold : COLORS.cyan} style={{height: 154, padding: 12}}>
            <div style={{position: 'relative', height: '100%', overflow: 'hidden', borderRadius: 14}}>
              <Img src={staticFile(game.thumb)} style={{width: '100%', height: '100%', objectFit: 'cover', opacity: 0.72}} />
              <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 25%, rgba(4,9,20,.88) 100%)'}} />
              <div style={{position: 'absolute', left: 12, top: 10, color: COLORS.text, fontSize: 28, fontWeight: 900}}>{String(game.number).padStart(2, '0')}</div>
              <div style={{position: 'absolute', left: 12, bottom: 10, color: COLORS.cyan, fontSize: 11, letterSpacing: 1.5}}>KAYIT / {String(game.number).padStart(2, '0')}</div>
            </div>
          </PremiumCard>
        ))}
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, bottom: 74, textAlign: 'center', color: COLORS.muted, fontSize: 16}}>Bot oynuyor · Oyun kodu değiştirilmedi · Puan sonra</div>
      <BottomMeta><Waveform /><span>03 / 08 · KÖR BAŞLANGIÇ</span></BottomMeta>
    </Background>
  );
};

export const GalleryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const compareOpacity = interpolate(frame, [58, 76], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.outExpo});
  return (
    <Background>
      <div style={{position: 'absolute', left: 64, top: 58, zIndex: 3}}>
        <Eyebrow>on farklı yorum</Eyebrow>
        <SafeText text={'OYUN GALAKSİSİ.'} maxWidth={650} maxLines={1} maxFontSize={58} style={{marginTop: 18}} />
      </div>
      <div style={{position: 'absolute', inset: '120px 0 70px', perspective: 1100, transformStyle: 'preserve-3d'}}>
        {GAMES.map((game, i) => {
          const angle = (i / GAMES.length) * Math.PI * 2 + t * 0.42;
          const x = 640 + Math.cos(angle) * 450;
          const y = 300 + Math.sin(angle) * 155;
          const scale = 0.68 + ((Math.sin(angle) + 1) / 2) * 0.26;
          const rotate = Math.sin(angle) * 24;
          return (
            <div key={game.number} style={{position: 'absolute', left: x, top: y, width: 190, height: 122, transform: `translate(-50%,-50%) rotateY(${rotate}deg) scale(${scale})`, opacity: 0.55 + scale * 0.4, borderRadius: 16, overflow: 'hidden', border: `1px solid ${COLORS.cyan}55`, boxShadow: '0 18px 45px rgba(0,0,0,.35)'}}>
              <Img src={staticFile(game.thumb)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              <div style={{position: 'absolute', left: 10, bottom: 8, padding: '4px 8px', borderRadius: 6, background: 'rgba(4,9,20,.82)', color: COLORS.text, fontSize: 12, fontWeight: 700}}>{String(game.number).padStart(2, '0')} · {game.game}</div>
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', right: 64, bottom: 82, width: 460, opacity: compareOpacity, transform: `translateY(${interpolate(compareOpacity, [0, 1], [22, 0])}px)`}}>
        <PremiumCard accent={COLORS.gold} style={{padding: 16}}>
          <div style={{fontSize: 12, color: COLORS.gold, letterSpacing: 2, marginBottom: 12}}>MINI KARŞILAŞTIRMA</div>
          <div style={{display: 'flex', gap: 12}}>
            {[GAMES[0], GAMES[7]].map((game) => <Img key={game.number} src={staticFile(game.thumb)} style={{width: 200, height: 112, objectFit: 'cover', borderRadius: 10}} />)}
          </div>
          <svg width={420} height={34} style={{marginTop: 8}}><path d="M 10 17 C 130 -10, 290 44, 410 17" fill="none" stroke={COLORS.gold} strokeWidth={2} {...evolvePath(compareOpacity, 'M 10 17 C 130 -10, 290 44, 410 17')} /></svg>
        </PremiumCard>
      </div>
      <BottomMeta><Waveform /><span>04 / 08 · GALERİ</span></BottomMeta>
    </Background>
  );
};

const CODE_SNIPPETS = [
  {
    file: '1/src/game/engine.ts',
    code: `export function queueDirection(state, nextDir) {\n  if (state.phase !== 'PLAYING') return;\n  if (nextDir === lastPlanned || isOpposite(nextDir, lastPlanned)) return;\n  if (state.dirQueue.length < 2) state.dirQueue.push(nextDir);\n}`,
  },
  {
    file: '8/src/game/core.ts',
    code: `export const stepFor = (eaten) =>\n  Math.max(70, 176 - eaten * 3.0);\n\nexport function stageFor(eaten) {\n  let stage = 0;\n  for (const t of STAGE_STARS) if (eaten >= t) stage++;\n  return Math.min(stage, THEMES.length - 1);\n}`,
  },
];

const NokiaFrame: React.FC<{children: React.ReactNode; label: string}> = ({children, label}) => (
  <div style={{width: 580, padding: '18px 18px 14px', borderRadius: 34, background: 'linear-gradient(145deg,#26384c,#0a1322 60%)', border: '1px solid rgba(190,220,255,.28)', boxShadow: '0 24px 70px rgba(0,0,0,.42)'}}>
    <div style={{height: 326, borderRadius: 18, overflow: 'hidden', background: '#02060d', border: '1px solid rgba(125,226,255,.18)'}}>{children}</div>
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '13px 4px 0', color: COLORS.muted, fontSize: 12, letterSpacing: 1.5}}><span>{label}</span><span style={{color: COLORS.cyan}}>● BOT KAYDI</span></div>
  </div>
);

export const MotionCodeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const codeProgress = interpolate(frame, [0, 100], [0, 1], {extrapolateRight: 'clamp', easing: EASE.outExpo});
  const linkPath = 'M 40 80 C 180 10, 280 150, 420 80';
  return (
    <Background accent={COLORS.gold}>
      <div style={{position: 'absolute', left: 64, top: 54}}><Eyebrow color={COLORS.gold}>oyun mantığı / kod</Eyebrow></div>
      <div style={{position: 'absolute', left: 64, top: 142}}><NokiaFrame label="PELAGIC · OYUN EKRANI"><OffthreadVideo src={staticFile('recordings/05-pelagic.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /></NokiaFrame></div>
      <div style={{position: 'absolute', right: 64, top: 142, width: 570}}>
        <PremiumCard accent={COLORS.cyan} style={{padding: 24, minHeight: 410}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20}}><span style={{color: COLORS.cyan, fontSize: 14, letterSpacing: 2}}>CODE NODE</span><span style={{color: COLORS.muted, fontSize: 12}}>gerçek kaynak parçaları</span></div>
          {CODE_SNIPPETS.map((snippet, i) => {
            const opacity = interpolate(codeProgress, [i * 0.28, i * 0.28 + 0.28], [0.25, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
            return <div key={snippet.file} style={{opacity, marginBottom: 20}}><div style={{fontSize: 12, color: COLORS.gold, marginBottom: 8}}>{snippet.file}</div><pre style={{margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#d7e7f7', fontFamily: 'Inter, sans-serif', fontSize: 13, lineHeight: 1.5}}>{snippet.code}</pre></div>;
          })}
        </PremiumCard>
      </div>
      <svg width={160} height={160} style={{position: 'absolute', left: 570, top: 280, overflow: 'visible'}}><path d={linkPath} fill="none" stroke={COLORS.gold} strokeWidth={3} {...evolvePath(codeProgress, linkPath)} /></svg>
      <BottomMeta><Waveform /><span>05 / 08 · OYUN + KOD</span></BottomMeta>
    </Background>
  );
};

export const CountdownScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const phase = Math.min(2, Math.floor(frame / 44));
  const local = frame % 44;
  const value = [3, 2, 1][phase];
  const progress = interpolate(local, [0, 43], [0, 1], {extrapolateRight: 'clamp', easing: EASE.outQuart});
  const enter = spring({frame: local, fps, config: {damping: 14}, durationInFrames: 30});
  const scale = interpolate(enter, [0, 1], [0.72, 1]);
  return (
    <Background accent={COLORS.gold}>
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: 50}}>
        <Eyebrow color={COLORS.gold}>puan sonra</Eyebrow>
        <div style={{position: 'relative', marginTop: 28, transform: `scale(${scale})`}}>
          <ScoreRing value={value} label="GERİ SAYIM" progress={progress} accent={COLORS.gold} size={250} />
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', color: 'transparent', background: 'linear-gradient(135deg,#fff 0%,#ffd76e 35%,#7de2ff 70%,#fff 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', fontSize: 92, fontWeight: 900, transform: `perspective(500px) rotateY(${Math.sin(frame / 18) * 12}deg)`}}>{value}</div>
        </div>
        <div style={{marginTop: 28, color: COLORS.text, fontSize: 30, fontWeight: 900, letterSpacing: '-.02em'}}>ÖNCE OYNAYALIM.</div>
        <div style={{marginTop: 10, color: COLORS.muted, fontSize: 18}}>Metalik sayaç · kilitli sistem · sıralama değişmiyor</div>
      </div>
      <BottomMeta><Waveform /><span>06 / 08 · GERİ SAYIM</span></BottomMeta>
    </Background>
  );
};

export const FinalGameplayScene: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = spring({frame, fps: 30, config: {damping: 200}, durationInFrames: 28});
  return (
    <Background>
      <div style={{position: 'absolute', left: 64, top: 48, zIndex: 2}}><Eyebrow>şimdi izle</Eyebrow></div>
      <div style={{position: 'absolute', left: 150, right: 150, top: 116, bottom: 96, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`}}>
        <NokiaFrame label="ABİS · OYUN EKRANI"><OffthreadVideo src={staticFile('recordings/08-abis.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /></NokiaFrame>
      </div>
      <div style={{position: 'absolute', left: 64, right: 64, bottom: 34, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}><Waveform /><div style={{color: COLORS.text, fontSize: 20, fontWeight: 800}}> Bot oynuyor. <span style={{color: COLORS.cyan}}>Oyunu izliyoruz.</span></div><span style={{color: COLORS.muted, fontSize: 13}}>07 / 08</span></div>
      <div style={{position: 'absolute', right: 64, top: 48, color: COLORS.muted, fontSize: 13}}>FRAME {String(frame).padStart(3, '0')}</div>
    </Background>
  );
};
