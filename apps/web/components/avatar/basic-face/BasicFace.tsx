/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { type RefObject, useEffect, useState, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { drawFriendlyMouth, getMouthSignature } from '../../../hooks/avatar/mouth-config';
import {
  computeEyeScale,
  computeHoverOffset,
  damp,
  MouthAnalyzer,
  TiltController,
} from '../../../hooks/avatar/face-animation';
import type { MouthShape } from '../../../hooks/avatar/mouth-config';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { createInnerFireSystem, type InnerFireSystem } from '@/lib/fire/inner-fire';
import { useAvatarRender, useInnerFire, useSpeechAnimation } from '@/lib/state';
import type { InnerFireConfig } from '@/lib/fire/config';
import {
  FrameRateMonitor,
  RENDER_QUALITY_PROFILES,
  resolvePixelRatio,
  useRenderQuality,
} from '@/lib/render-quality';
import {
  SceneEnvironmentTheme,
  setupSceneEnvironment,
} from '../../../hooks/avatar/useSceneEnvironment';

// Minimum volume level that indicates audio output is occurring
const AUDIO_OUTPUT_DETECTION_THRESHOLD = 0.05;

// Amount of delay between end of audio output and setting talking state to false
const TALKING_STATE_COOLDOWN_MS = 2000;
const FIRE_BLOOM_LAYER = 1;
// Longest frame step fed to the animation (avoids jumps after a stall).
const MAX_FRAME_DT_SECONDS = 0.1;
const NEUTRAL_MOUTH: MouthShape = { viseme: 'Neutral', intensity: 0, open: 0, spread: 0, round: 0 };

type BasicFaceProps = {
  /** The canvas element on which to render the face. */
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  /** The radius of the face. */
  readonly radius?: number;
  /** The color of the face. */
  readonly color?: string;
  /** The default 3D room theme behind the avatar. */
  readonly sceneTheme?: SceneEnvironmentTheme;
};

/** Scales the particle count for the current quality tier. */
function scaleFireConfig(config: InnerFireConfig, particleFactor: number): InnerFireConfig {
  if (particleFactor === 1) return config;
  return {
    ...config,
    particles: {
      ...config.particles,
      count: Math.max(150, Math.round(config.particles.count * particleFactor)),
    },
  };
}

/** Soft radial sprite used as a cheap stand-in for bloom on low-end GPUs. */
function buildGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.22)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Build a 4-step toon gradient map using DataTexture (WebGL2-safe, no FLIP_Y issues). */
function buildGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([128, 168, 210, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export default function BasicFace({
  canvasRef,
  radius: _radius = 250,
  color,
  sceneTheme = 'light',
}: BasicFaceProps) {
  const innerFireRef = useRef<InnerFireSystem | null>(null);
  const innerFireConfig = useInnerFire(state => state.config);
  const avatarRenderConfig = useAvatarRender(state => state.config);
  const qualityTier = useRenderQuality(state => state.tier);
  const quality = RENDER_QUALITY_PROFILES[qualityTier];

  // Audio output volume (read via ref in the animation loop to avoid per-tick re-renders)
  const { volumeRef, audioStreamer } = useLiveAPIContext();

  // Talking state (React state only toggles when it actually changes)
  const [isTalking, setIsTalking] = useState(false);

  // All per-frame face animation (blink, hover, tilt, lip-sync) runs inside the
  // Three.js loop below; nothing here triggers a React render per frame.
  const mouthAnalyzerRef = useRef<MouthAnalyzer | null>(null);
  useEffect(() => {
    mouthAnalyzerRef.current = audioStreamer ? new MouthAnalyzer(audioStreamer.analyser) : null;
    return () => { mouthAnalyzerRef.current = null; };
  }, [audioStreamer]);

  // Resize handler installed by the scene effect (no rebuild on resize)
  const resizeRef = useRef<((width: number, height: number) => void) | null>(null);

  // Synchronize dynamic variables with refs to feed into the Three.js loop without closures going stale
  const colorRef = useRef(color);
  const innerFireConfigRef = useRef(innerFireConfig);
  const avatarRenderConfigRef = useRef(avatarRenderConfig);
  const sceneThemeRef = useRef(sceneTheme);

  useEffect(() => { colorRef.current = color; }, [color]);
  useEffect(() => { innerFireConfigRef.current = innerFireConfig; }, [innerFireConfig]);
  useEffect(() => { avatarRenderConfigRef.current = avatarRenderConfig; }, [avatarRenderConfig]);
  useEffect(() => { sceneThemeRef.current = sceneTheme; }, [sceneTheme]);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 800,
    height: typeof window !== 'undefined' ? window.innerHeight : 600,
  }));

  useEffect(() => {
    const handleResize = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const canvasWidth = viewport.width;
  const canvasHeight = viewport.height;

  // Responsive FOV: on portrait screens widen the field of view so the scene
  // fits to width instead of height.
  const responsiveFOV = (() => {
    const aspect = canvasWidth / canvasHeight;
    return aspect < 1 ? Math.min(48 / aspect, 85) : 48;
  })();

  // Handle resizing the WebGL renderer and updating camera projection
  useEffect(() => {
    resizeRef.current?.(canvasWidth, canvasHeight);
  }, [canvasWidth, canvasHeight]);

  // Overlays with backdrop-filter re-blur the animated canvas every frame.
  useEffect(() => {
    document.body.classList.toggle('quality-low', !quality.overlayBlur);
    return () => document.body.classList.remove('quality-low');
  }, [quality.overlayBlur]);

  // Main Three.js Scene Setup (Runs once on mount)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // ── 1. Scene, Camera, Renderer ──────────────────────────────────────────
    const scene = new THREE.Scene();

    // Pulled-back, slightly raised camera looking gently downward so the floor,
    // ceiling and side walls enter the frame and their edges converge toward the
    // back wall (one-point perspective), which is what reads as a 3D room.
    const camera = new THREE.PerspectiveCamera(responsiveFOV, canvasWidth / canvasHeight, 0.1, 1000);
    camera.position.set(0, 0.9, 8.5);
    camera.lookAt(0, 0.0, -2);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      // The room fills the whole frame, so an opaque canvas is cheaper to composite.
      alpha: false,
      // MSAA on the default framebuffer is wasted when post-processing (the
      // EffectComposer's render targets are not multisampled); without
      // post-processing it costs too much fill rate on low-end GPUs.
      antialias: false,
      powerPreference: 'high-performance',
    });
    // The selective fire-bloom pass is cleared with this color and then *added*
    // on top of the scene, so with post-processing it must stay transparent
    // black. Only the direct (low tier) path may clear to the room color.
    if (quality.postprocessing === 'none') {
      renderer.setClearColor(sceneTheme === 'light' ? '#e8f0ff' : '#1a1a28', 1);
    } else {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = avatarRenderConfigRef.current.sceneExposure;
    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // ── 1b. Bloom post-processing ───────────────────────────────────────────
    // high:   selective fire/body bloom + subtle scene bloom (original look).
    // medium: selective fire/body bloom only, rendered at reduced resolution.
    // low:    no post-processing; an additive glow sprite fakes the halo.
    let composer: EffectComposer | null = null;
    let fireBloomComposer: EffectComposer | null = null;
    let fireBloomPass: UnrealBloomPass | null = null;
    let sceneBloomPass: UnrealBloomPass | null = null;

    if (quality.postprocessing !== 'none') {
      composer = new EffectComposer(renderer);
      fireBloomPass = new UnrealBloomPass(
        new THREE.Vector2(canvasWidth, canvasHeight),
        innerFireConfigRef.current.bloom.strength,
        innerFireConfigRef.current.bloom.radius,
        innerFireConfigRef.current.bloom.threshold
      );
      fireBloomComposer = new EffectComposer(renderer);
      fireBloomComposer.renderToScreen = false;
      fireBloomComposer.addPass(new RenderPass(scene, camera));
      fireBloomComposer.addPass(fireBloomPass);

      const fireBloomMixPass = new ShaderPass(
        new THREE.ShaderMaterial({
          uniforms: {
            baseTexture: { value: null },
            bloomTexture: { value: fireBloomComposer.renderTarget2.texture },
          },
          vertexShader: `
            varying vec2 vUv;

            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D baseTexture;
            uniform sampler2D bloomTexture;
            varying vec2 vUv;

            void main() {
              gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv);
            }
          `,
        }),
        'baseTexture'
      );
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(fireBloomMixPass);
      if (quality.postprocessing === 'full') {
        sceneBloomPass = new UnrealBloomPass(
          new THREE.Vector2(canvasWidth, canvasHeight),
          avatarRenderConfigRef.current.sceneBloomStrength,
          avatarRenderConfigRef.current.sceneBloomRadius,
          avatarRenderConfigRef.current.sceneBloomThreshold
        );
        composer.addPass(sceneBloomPass);
      }
      composer.addPass(new OutputPass());
    }

    // Dynamic resolution: on the low tier, step the resolution down further
    // when frames are still too slow.
    let dynamicScale = 1;
    const applySize = (width: number, height: number) => {
      const pixelRatio = resolvePixelRatio(quality, width, height, window.devicePixelRatio || 1, dynamicScale);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      if (composer && fireBloomComposer) {
        composer.setPixelRatio(pixelRatio);
        composer.setSize(width, height);
        fireBloomComposer.setPixelRatio(pixelRatio * quality.bloomScale);
        fireBloomComposer.setSize(width, height);
      }
      const aspect = width / height;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(48 / aspect, 85) : 48;
      camera.updateProjectionMatrix();
    };
    applySize(canvasWidth, canvasHeight);
    resizeRef.current = applySize;

    // ── 2. Toon shading gradient map ────────────────────────────────────────
    const gradientMap = buildGradientMap();

    // ── 3. Materials ────────────────────────────────────────────────────────
    const initialColor = colorRef.current || '#5B9BF5';
    const bodyMat = new THREE.MeshToonMaterial({
      color: initialColor,
      gradientMap,
      emissive: new THREE.Color(initialColor),
      emissiveIntensity: avatarRenderConfigRef.current.bodyEmissiveIntensity,
      transparent: avatarRenderConfigRef.current.bodyTransparent,
      opacity: avatarRenderConfigRef.current.bodyOpacity,
      depthWrite: avatarRenderConfigRef.current.bodyDepthWrite,
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: '#1F2430',
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const eyeHighlightMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });

    // ── 4. Geometries ───────────────────────────────────────────────────────
    const bodyGeom = new THREE.SphereGeometry(1.55, 32, 32);
    const eyeGeom = new THREE.SphereGeometry(0.16, 32, 32);
    const eyeHighlightGeom = new THREE.SphereGeometry(0.045, 16, 16);
    const mouthGeom = new THREE.PlaneGeometry(0.78, 0.78);

    // ── 5. Character node hierarchy ─────────────────────────────────────────
    const characterGroup = new THREE.Group();
    scene.add(characterGroup);

    // Body
    const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
    bodyMesh.renderOrder = 1;
    bodyMesh.layers.enable(FIRE_BLOOM_LAYER);
    bodyMesh.castShadow = quality.shadows;
    bodyMesh.scale.set(1.04, 1.15, 0.88);
    characterGroup.add(bodyMesh);

    const innerFire = createInnerFireSystem(
      scaleFireConfig(innerFireConfigRef.current, quality.particleFactor),
      initialColor
    );
    innerFire.points.layers.enable(FIRE_BLOOM_LAYER);
    innerFireRef.current = innerFire;
    bodyMesh.add(innerFire.root);

    // Soft black eyes with tiny highlights
    const leftEyePivot = new THREE.Group();
    leftEyePivot.rotation.x = THREE.MathUtils.degToRad(-14.2);
    leftEyePivot.rotation.y = THREE.MathUtils.degToRad(-16.3);
    bodyMesh.add(leftEyePivot);

    const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
    leftEye.renderOrder = 3;
    leftEye.position.set(0, 0, 1.55);
    leftEye.scale.set(1.0, 1.15, 0.42);
    leftEyePivot.add(leftEye);

    const rightEyePivot = new THREE.Group();
    rightEyePivot.rotation.x = THREE.MathUtils.degToRad(-14.2);
    rightEyePivot.rotation.y = THREE.MathUtils.degToRad(16.3);
    bodyMesh.add(rightEyePivot);

    const rightEye = new THREE.Mesh(eyeGeom, eyeMat);
    rightEye.renderOrder = 3;
    rightEye.position.set(0, 0, 1.55);
    rightEye.scale.set(1.0, 1.15, 0.42);
    rightEyePivot.add(rightEye);

    const leftEyeHighlight = new THREE.Mesh(eyeHighlightGeom, eyeHighlightMat);
    leftEyeHighlight.renderOrder = 4;
    leftEyeHighlight.position.set(-0.04, 0.04, 0.12);
    leftEye.add(leftEyeHighlight);

    const rightEyeHighlight = new THREE.Mesh(eyeHighlightGeom, eyeHighlightMat);
    rightEyeHighlight.renderOrder = 4;
    rightEyeHighlight.position.set(-0.04, 0.04, 0.12);
    rightEye.add(rightEyeHighlight);

    // ── Mouth canvas texture ─────────────────────────────────────────────────
    const mouthCanvas = document.createElement('canvas');
    mouthCanvas.width  = 256;
    mouthCanvas.height = 256;
    const mouthCtx = mouthCanvas.getContext('2d')!;

    const mouthTexture = new THREE.CanvasTexture(mouthCanvas);
    // flipY = false prevents UNPACK_FLIP_Y_WEBGL=1 leaking into any internal
    // texImage3D call (Three.js r152+ WebGL2 bug). Compensate by flipping the
    // plane's UV V-coordinates so the mouth still renders right-side up.
    mouthTexture.flipY = false;
    // CanvasTexture defaults to NoColorSpace (linear), but the canvas paints in
    // sRGB. Without this, Three.js skips the sRGB→linear conversion and then
    // re-encodes to sRGB on output, making dark colors appear washed-out grey.
    mouthTexture.colorSpace = THREE.SRGBColorSpace;
    const mouthUVs = mouthGeom.attributes.uv;
    for (let i = 0; i < mouthUVs.count; i++) {
      mouthUVs.setY(i, 1.0 - mouthUVs.getY(i));
    }
    mouthUVs.needsUpdate = true;

    const mouthMat = new THREE.MeshBasicMaterial({
      map: mouthTexture,
      transparent: true,
      depthWrite: false,
    });
    const mouthPivot = new THREE.Group();
    mouthPivot.rotation.x = THREE.MathUtils.degToRad(8.2);
    bodyMesh.add(mouthPivot);

    const mouthMesh = new THREE.Mesh(mouthGeom, mouthMat);
    mouthMesh.renderOrder = 5;
    mouthMesh.position.set(0, 0, 1.55);
    mouthPivot.add(mouthMesh);

    // ── 6. Environment (walls, lights, fog) ──────────────────────────────────
    const cleanupEnvironment = setupSceneEnvironment(scene, {
      theme: sceneTheme,
      enableShadows: quality.shadows,
      extraLights: quality.extraLights,
    });

    // Cheap halo replacing bloom when post-processing is off.
    let glowTexture: THREE.CanvasTexture | null = null;
    let glowMaterial: THREE.SpriteMaterial | null = null;
    if (quality.postprocessing === 'none') {
      glowTexture = buildGlowTexture();
      glowMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        color: initialColor,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const glow = new THREE.Sprite(glowMaterial);
      glow.scale.set(6.4, 6.4, 1);
      glow.position.set(0, 0, -0.4);
      glow.renderOrder = -1;
      characterGroup.add(glow);
    }

    // ── 7. Mouse/Touch tracker ───────────────────────────────────────────────
    const mouse = { x: 0, y: 0 };
    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      let clientX, clientY;
      if ('touches' in e) {
        if (e.touches.length > 0) {
          clientX = e.touches[0].clientX;
          clientY = e.touches[0].clientY;
        } else {
          return;
        }
      } else {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      mouse.x =  (clientX / window.innerWidth)  * 2 - 1;
      mouse.y = -(clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchstart', handleMouseMove);
    window.addEventListener('touchmove', handleMouseMove);

    // ── 7b. Saccades (Rapid eye micro-movements) ─────────────────────────────
    let nextSaccadeTime = performance.now() + 2000;
    const saccadeTarget = { x: 0, y: 0 };
    const currentSaccade = { x: 0, y: 0 };

    // ── 8. Animation loop ─────────────────────────────────────────────────────
    let animationId = 0;
    let lastMouthSignature = '';
    let lastColor = '';
    let lastLoudAt = 0;
    let talkingState = false;
    let lastFrameSeconds = 0;
    const tilt = new TiltController(5, 0.075);
    // Small slack so a 60 Hz display reliably yields every other frame at 30 fps.
    const minFrameSeconds = 1 / quality.maxFps - 0.002;
    const frameMonitor = new FrameRateMonitor(quality.maxFps);
    let slowReported = false;

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const elapsedSeconds = performance.now() / 1000;
      if (lastFrameSeconds !== 0 && elapsedSeconds - lastFrameSeconds < minFrameSeconds) return;
      const rawDt = lastFrameSeconds === 0 ? 0 : elapsedSeconds - lastFrameSeconds;
      const dt = lastFrameSeconds === 0
        ? 1 / 60
        : Math.min(Math.max(rawDt, 0), MAX_FRAME_DT_SECONDS);
      lastFrameSeconds = elapsedSeconds;

      // Adaptive quality: step down when frames are consistently over budget.
      if (rawDt > 0 && !slowReported && frameMonitor.sample(rawDt * 1000)) {
        const { setting, autoTier } = useRenderQuality.getState();
        if (setting === 'auto' && autoTier !== 'low') {
          slowReported = true;
          useRenderQuality.getState().reportSlowFrames();
        } else if (dynamicScale > 0.6) {
          dynamicScale = Math.max(0.6, dynamicScale - 0.15);
          applySize(window.innerWidth, window.innerHeight);
          frameMonitor.reset();
        }
      }

      // Talking detection from output volume (read via ref to avoid per-tick re-renders)
      const talkingNowMs = elapsedSeconds * 1000;
      if (volumeRef.current > AUDIO_OUTPUT_DETECTION_THRESHOLD) {
        lastLoudAt = talkingNowMs;
      }
      const shouldBeTalking =
        lastLoudAt !== 0 && talkingNowMs - lastLoudAt < TALKING_STATE_COOLDOWN_MS;
      if (shouldBeTalking !== talkingState) {
        talkingState = shouldBeTalking;
        setIsTalking(shouldBeTalking);
      }

      // Body color update
      if (colorRef.current !== lastColor) {
        lastColor = colorRef.current || '#5B9BF5';
        bodyMat.color.set(lastColor);
        bodyMat.emissive.set(lastColor);
        innerFire.setAvatarColor(lastColor);
        glowMaterial?.color.set(lastColor);
      }

      const isLightTheme = sceneThemeRef.current === 'light';
      bodyMat.emissiveIntensity = avatarRenderConfigRef.current.bodyEmissiveIntensity;
      bodyMat.transparent = avatarRenderConfigRef.current.bodyTransparent;
      bodyMat.opacity = avatarRenderConfigRef.current.bodyOpacity;
      bodyMat.depthWrite = avatarRenderConfigRef.current.bodyDepthWrite;
      renderer.toneMappingExposure = isLightTheme
        ? avatarRenderConfigRef.current.sceneExposure * 0.88
        : avatarRenderConfigRef.current.sceneExposure;
      if (fireBloomPass) {
        fireBloomPass.strength = innerFireConfigRef.current.bloom.strength;
        fireBloomPass.radius = innerFireConfigRef.current.bloom.radius;
        fireBloomPass.threshold = innerFireConfigRef.current.bloom.threshold;
      }
      if (sceneBloomPass) {
        sceneBloomPass.strength = isLightTheme
          ? avatarRenderConfigRef.current.sceneBloomStrength * 0.6
          : avatarRenderConfigRef.current.sceneBloomStrength;
        sceneBloomPass.radius = avatarRenderConfigRef.current.sceneBloomRadius;
        sceneBloomPass.threshold = isLightTheme
          ? Math.max(avatarRenderConfigRef.current.sceneBloomThreshold, 0.4)
          : avatarRenderConfigRef.current.sceneBloomThreshold;
      }

      // Eye blink — squash both eyes vertically
      const currentEyeScale = computeEyeScale(elapsedSeconds);
      leftEye.scale.y = 1.15 * currentEyeScale;
      rightEye.scale.y = 1.15 * currentEyeScale;
      leftEye.scale.x = 1 + (1 - currentEyeScale) * 0.18;
      rightEye.scale.x = 1 + (1 - currentEyeScale) * 0.18;

      // Saccades (Rapid eye movements)
      const nowMs = performance.now();
      if (nowMs > nextSaccadeTime) {
        if (Math.random() > 0.4) {
          // Dart eyes
          saccadeTarget.x = (Math.random() - 0.5) * 0.15;
          saccadeTarget.y = (Math.random() - 0.5) * 0.15;
          nextSaccadeTime = nowMs + 150 + Math.random() * 400; // brief dart
        } else {
          // Return to center
          saccadeTarget.x = 0;
          saccadeTarget.y = 0;
          nextSaccadeTime = nowMs + 2000 + Math.random() * 3000; // wait before next dart
        }
      }
      const saccadeEase = damp(0.4, dt);
      currentSaccade.x = THREE.MathUtils.lerp(currentSaccade.x, saccadeTarget.x, saccadeEase);
      currentSaccade.y = THREE.MathUtils.lerp(currentSaccade.y, saccadeTarget.y, saccadeEase);

      leftEyePivot.rotation.x = THREE.MathUtils.degToRad(-14.2) + currentSaccade.y;
      leftEyePivot.rotation.y = THREE.MathUtils.degToRad(-16.3) + currentSaccade.x;
      rightEyePivot.rotation.x = THREE.MathUtils.degToRad(-14.2) + currentSaccade.y;
      rightEyePivot.rotation.y = THREE.MathUtils.degToRad(16.3) + currentSaccade.x;

      // Procedural viseme drawing keeps the lip sync while avoiding uncanny mouth art.
      const currentMouthShape = mouthAnalyzerRef.current?.update(dt, useSpeechAnimation.getState().config)
        ?? NEUTRAL_MOUTH;
      const mouthSignature = getMouthSignature(currentMouthShape);
      if (mouthSignature !== lastMouthSignature) {
        lastMouthSignature = mouthSignature;
        drawFriendlyMouth(mouthCtx, currentMouthShape);
        mouthTexture.needsUpdate = true;
      }

      // Hover bobbing
      const hoverY = (computeHoverOffset(elapsedSeconds) / 10) * 0.18;
      characterGroup.position.y = hoverY + Math.sin(elapsedSeconds * 1.8) * 0.035;
      const speechBounce = talkingState
        ? Math.sin(elapsedSeconds * 12) * 0.018 * avatarRenderConfigRef.current.talkingBounceIntensity
        : 0;
      bodyMesh.scale.set(1.04 + speechBounce, 1.15 - speechBounce * 0.45, 0.88);

      // Fire animation inside the body core.
      innerFire.update(elapsedSeconds, talkingState, dt);

      // Head gently turns toward cursor
      if (document.body.classList.contains('cursor-hidden')) {
        const idleEase = damp(0.02, dt);
        mouse.x = THREE.MathUtils.lerp(mouse.x, 0, idleEase);
        mouse.y = THREE.MathUtils.lerp(mouse.y, 0, idleEase);
      }
      const headEase = damp(0.08, dt);
      bodyMesh.rotation.y = THREE.MathUtils.lerp(bodyMesh.rotation.y, mouse.x * 1.5, headEase);
      bodyMesh.rotation.x = THREE.MathUtils.lerp(bodyMesh.rotation.x, -mouse.y * 1.5, headEase);

      // Speech tilt
      const targetTilt = (tilt.update(elapsedSeconds, dt, talkingState) * Math.PI) / 180;
      characterGroup.rotation.z = THREE.MathUtils.lerp(characterGroup.rotation.z, targetTilt, damp(0.1, dt));

      if (composer && fireBloomComposer) {
        const previousCameraLayersMask = camera.layers.mask;
        const previousBackground = scene.background;
        camera.layers.set(FIRE_BLOOM_LAYER);
        scene.background = null;
        fireBloomComposer.render();
        scene.background = previousBackground;
        camera.layers.mask = previousCameraLayersMask;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    // Stop rendering entirely while the tab / Android app is in the background.
    const handleVisibilityChange = () => {
      cancelAnimationFrame(animationId);
      animationId = 0;
      if (!document.hidden) {
        lastFrameSeconds = 0;
        frameMonitor.reset();
        animate();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (!document.hidden) animate();

    // ── 9. Cleanup ────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(animationId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleMouseMove);
      window.removeEventListener('touchmove', handleMouseMove);
      cleanupEnvironment();

      bodyGeom.dispose(); bodyMat.dispose();
      eyeGeom.dispose(); eyeMat.dispose();
      eyeHighlightGeom.dispose(); eyeHighlightMat.dispose();
      mouthGeom.dispose(); mouthMat.dispose();
      innerFire.dispose();
      innerFireRef.current = null;
      mouthTexture.dispose();
      gradientMap.dispose();
      glowTexture?.dispose();
      glowMaterial?.dispose();
      fireBloomPass?.dispose();
      sceneBloomPass?.dispose();
      composer?.dispose();
      fireBloomComposer?.dispose();
      resizeRef.current = null;
      renderer.dispose();
    };
    // The scene is rebuilt only when the theme or quality tier changes. Size and
    // FOV changes go through resizeRef, and per-frame values are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneTheme, qualityTier]);

  useEffect(() => {
    innerFireRef.current?.replaceConfig(scaleFireConfig(innerFireConfig, quality.particleFactor));
  }, [innerFireConfig, quality.particleFactor]);

  return (
    <div
      className={`basic-face${isTalking ? ' is-talking' : ''}`}
    >
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
      />
    </div>
  );
}


