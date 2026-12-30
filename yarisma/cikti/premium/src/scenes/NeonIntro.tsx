import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Bloom, DepthOfField, EffectComposer, Vignette} from '@react-three/postprocessing';
import {COLORS, EASE} from '../theme';

const PARTICLE_COUNT = 1800;
const random = (index: number, salt: number): number => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

const CameraRig: React.FC = () => {
  const {camera} = useThree();
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const progress = interpolate(frame, [0, 89], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: EASE.inOutCubic,
    });
    const angle = interpolate(progress, [0, 1], [-0.11, 0.11]);
    camera.position.set(Math.sin(angle) * 1.25, 0.72 + Math.sin(progress * Math.PI) * 0.22, 12 - progress * 1.35);
    camera.lookAt(0.8, 0, -6);
    camera.updateProjectionMatrix();
  }, [camera, frame]);
  return null;
};

const ParticleField: React.FC<{frame: number}> = ({frame}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({length: PARTICLE_COUNT}, (_, i) => ({
        x: (random(i, 1) - 0.5) * 15 + 0.8,
        y: (random(i, 2) - 0.5) * 8,
        z: random(i, 3) * 26 - 24,
        speed: 0.3 + random(i, 4) * 0.9,
        size: 0.012 + random(i, 5) * 0.026,
      })),
    [],
  );
  useLayoutEffect(() => {
    if (!ref.current) return;
    particles.forEach((particle, i) => {
      const z = ((particle.z + frame * 0.012 * particle.speed + 24) % 26) - 24;
      dummy.position.set(
        particle.x + Math.sin(frame * 0.018 + i) * 0.08,
        particle.y + Math.cos(frame * 0.014 + i * 0.7) * 0.06,
        z,
      );
      dummy.scale.setScalar(particle.size);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [dummy, frame, particles]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={COLORS.cyan} transparent opacity={0.32} />
    </instancedMesh>
  );
};

const Tunnel: React.FC<{frame: number}> = ({frame}) => {
  const drift = (frame * 0.012) % 2.4;
  return (
    <group position={[0.8, 0, 0]}>
      {Array.from({length: 16}, (_, i) => {
        const z = 2 - i * 2.4 + drift;
        return (
          <mesh key={i} position={[0, 0, z]}>
            <torusGeometry args={[3.15, 0.026, 8, 72]} />
            <meshStandardMaterial
              color={i % 4 === 0 ? COLORS.blue : COLORS.cyan}
              emissive={COLORS.cyan}
              emissiveIntensity={0.32}
              metalness={0.82}
              roughness={0.24}
            />
          </mesh>
        );
      })}
      {Array.from({length: 10}, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        return (
          <mesh key={`rail-${i}`} position={[Math.cos(angle) * 3.15, Math.sin(angle) * 3.15, -12]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 28, 6]} />
            <meshBasicMaterial color={COLORS.blue} transparent opacity={0.16} />
          </mesh>
        );
      })}
    </group>
  );
};

const NeonSnake: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const t = frame / fps;
  const headZ = -3.5 + t * 0.65;
  const segments = Array.from({length: 28}, (_, i) => ({
    x: 0.9 + Math.sin(i * 0.38 + t * 2.4) * (1.05 - i * 0.012),
    y: Math.sin(i * 0.31 + t * 1.7) * 0.62,
    z: headZ - i * 0.30,
    i,
  }));
  const food = {x: 2.15, y: 0.48, z: headZ - 1.25};
  return (
    <group>
      {segments.map(({x, y, z, i}) => {
        const radius = i === 0 ? 0.27 : Math.max(0.12, 0.21 - i * 0.003);
        return (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[radius, 18, 18]} />
            <meshStandardMaterial
              color={COLORS.cyan}
              emissive={COLORS.cyan}
              emissiveIntensity={i === 0 ? 0.7 : 0.38}
              metalness={0.68}
              roughness={0.26}
            />
          </mesh>
        );
      })}
      <mesh position={[food.x, food.y, food.z]} castShadow>
        <sphereGeometry args={[0.17, 20, 20]} />
        <meshStandardMaterial color={COLORS.gold} emissive={COLORS.gold} emissiveIntensity={1.3} metalness={0.5} roughness={0.2} />
      </mesh>
      <pointLight position={[food.x, food.y, food.z]} color={COLORS.gold} intensity={1.4} distance={4} />
    </group>
  );
};

const World: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <>
      <color attach="background" args={['#040914']} />
      <fog attach="fog" args={['#040914', 15, 34]} />
      <CameraRig />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 8]} intensity={1.25} color="#d9f4ff" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <pointLight position={[-4, 2, 4]} intensity={1.8} color={COLORS.cyan} />
      <mesh position={[0.8, -2.45, -10]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 38]} />
        <meshStandardMaterial color={COLORS.inkDeep} metalness={0.25} roughness={0.82} />
      </mesh>
      <Tunnel frame={frame} />
      <NeonSnake frame={frame} fps={fps} />
      <ParticleField frame={frame} />
      <EffectComposer multisampling={0} frameBufferType={THREE.UnsignedByteType}>
        <Bloom intensity={0.38} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
        <DepthOfField worldFocusDistance={18} worldFocusRange={12} bokehScale={0.18} resolutionScale={0.5} />
        <Vignette offset={0.35} darkness={0.45} />
      </EffectComposer>
    </>
  );
};

export const NeonIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: 26});
  const titleY = interpolate(enter, [0, 1], [22, 0]);
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.inkDeep, fontFamily: 'Inter, sans-serif'}}>
      <ThreeCanvas width={1280} height={720} camera={{position: [0, 0.7, 12], fov: 48}} gl={{antialias: true}} shadows>
        <World />
      </ThreeCanvas>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(4,9,20,.88) 0%, rgba(4,9,20,.46) 38%, transparent 68%)', pointerEvents: 'none'}} />
      <div style={{position: 'absolute', left: 64, top: 92, maxWidth: 650, color: COLORS.text, transform: `translateY(${titleY}px)`}}>
        <div style={{fontSize: 14, letterSpacing: 3.5, color: COLORS.cyan, fontWeight: 700, marginBottom: 24}}>ERKAN YAPRAK · KÖR JÜRİ</div>
        <div style={{fontSize: 78, lineHeight: 0.98, letterSpacing: '-0.055em', fontWeight: 900}}>
          10 MODEL.<br /><span style={{color: COLORS.cyan}}>TEK PROMPT.</span>
        </div>
        <div style={{fontSize: 21, color: COLORS.muted, marginTop: 26, lineHeight: 1.45}}>
          Modern Nokia 3310 Snake<br />Aynı görev. On farklı dünya.
        </div>
      </div>
      <div style={{position: 'absolute', right: 54, bottom: 38, color: COLORS.muted, fontSize: 12, letterSpacing: 2}}>NEON TÜNEL · 01</div>
    </AbsoluteFill>
  );
};
