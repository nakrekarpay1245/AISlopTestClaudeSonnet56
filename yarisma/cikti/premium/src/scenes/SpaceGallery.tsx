import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useLoader, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Bloom, DepthOfField, EffectComposer, Vignette} from '@react-three/postprocessing';
import {GAMES} from '../data/games';
import {COLORS, EASE} from '../theme';

const STAR_COUNT = 1200;
const CARD_WIDTH = 3.65;
const CARD_HEIGHT = 2.05;
const seeded = (index: number, salt: number): number => {
  const value = Math.sin(index * 17.17 + salt * 91.73) * 43758.5453;
  return value - Math.floor(value);
};

const GalleryCamera: React.FC = () => {
  const {camera} = useThree();
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const progress = interpolate(frame, [0, 209], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: EASE.inOutCubic,
    });
    const angle = interpolate(progress, [0, 1], [-0.10, 0.10]);
    camera.position.set(Math.sin(angle) * 2.2, 0.9 + Math.sin(progress * Math.PI) * 0.35, 9.8 - progress * 0.8);
    camera.lookAt(0, 0, -4);
    camera.updateProjectionMatrix();
  }, [camera, frame]);
  return null;
};

const Stars: React.FC = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    if (!ref.current) return;
    for (let i = 0; i < STAR_COUNT; i++) {
      const angle = seeded(i, 1) * Math.PI * 2;
      const radius = 8 + seeded(i, 2) * 18;
      dummy.position.set(
        Math.cos(angle) * radius,
        (seeded(i, 3) - 0.5) * 12,
        -4 + Math.sin(angle) * radius,
      );
      dummy.scale.setScalar(0.008 + seeded(i, 4) * 0.012 + Math.sin(frame * 0.02 + i) * 0.001);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [dummy, frame]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, STAR_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 5, 5]} />
      <meshBasicMaterial color={COLORS.cyan} transparent opacity={0.22} />
    </instancedMesh>
  );
};

const GalleryWorld: React.FC<{activeIndex: number}> = ({activeIndex}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const urls = useMemo(() => GAMES.map((game) => staticFile(game.thumb)), []);
  const textures = useLoader(THREE.TextureLoader, urls);
  textures.forEach((texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    // Temiz kırpılmış oyun kareleri kullanılır; model adı ve puan paneli yoktur.
    texture.needsUpdate = true;
  });
  const t = frame / fps;
  const activeEnter = interpolate(frame % 21, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE.outExpo,
  });
  return (
    <>
      <color attach="background" args={['#040914']} />
      <fog attach="fog" args={['#040914', 14, 30]} />
      <GalleryCamera />
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 5, 8]} intensity={1.1} color="#d9f4ff" />
      <Stars />
      {textures.map((texture, i) => {
        const column = i % 5;
        const row = Math.floor(i / 5);
        const edge = column - 2;
        const x = edge * 4.25 + Math.sin(t * 0.4 + row) * 0.08;
        const z = -4 - Math.abs(edge) * 0.28 + row * 0.18 + Math.sin(t * 0.35 + column) * 0.08;
        const y = row === 0 ? 1.15 : -1.25;
        const active = activeIndex === i;
        const scale = active ? 1.07 + activeEnter * 0.035 : 1;
        const borderColor = active ? COLORS.gold : COLORS.cyan;
        const borderOpacity = active ? 0.9 : 0.28;
        return (
          <group key={GAMES[i].number} position={[x, y, z]} rotation={[0, -edge * 0.055 + Math.sin(t * 0.3) * 0.02, 0]} scale={scale}>
            <mesh position={[0, 0, -0.035]}>
              <planeGeometry args={[CARD_WIDTH + 0.13, CARD_HEIGHT + 0.13]} />
              <meshBasicMaterial color={active ? COLORS.gold : COLORS.ink} transparent opacity={active ? 0.16 : 1} />
            </mesh>
            <mesh>
              <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
            <mesh position={[0, CARD_HEIGHT / 2 + 0.035, 0.02]}><planeGeometry args={[CARD_WIDTH + 0.07, 0.025]} /><meshBasicMaterial color={borderColor} transparent opacity={borderOpacity} /></mesh>
            <mesh position={[0, -CARD_HEIGHT / 2 - 0.035, 0.02]}><planeGeometry args={[CARD_WIDTH + 0.07, 0.025]} /><meshBasicMaterial color={borderColor} transparent opacity={borderOpacity} /></mesh>
            <mesh position={[-CARD_WIDTH / 2 - 0.035, 0, 0.02]}><planeGeometry args={[0.025, CARD_HEIGHT + 0.07]} /><meshBasicMaterial color={borderColor} transparent opacity={borderOpacity} /></mesh>
            <mesh position={[CARD_WIDTH / 2 + 0.035, 0, 0.02]}><planeGeometry args={[0.025, CARD_HEIGHT + 0.07]} /><meshBasicMaterial color={borderColor} transparent opacity={borderOpacity} /></mesh>
          </group>
        );
      })}
      <EffectComposer multisampling={0} frameBufferType={THREE.UnsignedByteType}>
        <Bloom intensity={0.22} luminanceThreshold={0.9} luminanceSmoothing={0.16} />
        <DepthOfField worldFocusDistance={12} worldFocusRange={9} bokehScale={0.1} resolutionScale={0.5} />
        <Vignette offset={0.35} darkness={0.42} />
      </EffectComposer>
    </>
  );
};

export const SpaceGallery: React.FC<{activeIndex?: number}> = ({activeIndex = 0}) => (
  <ThreeCanvas width={1280} height={720} camera={{position: [0, 0.9, 9.8], fov: 50}} gl={{antialias: true}}>
    <GalleryWorld activeIndex={activeIndex} />
  </ThreeCanvas>
);
