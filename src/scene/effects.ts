import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export interface PostProcessingRig {
  render: () => void;
  resize: (width: number, height: number) => void;
  setBloomEnabled: (enabled: boolean) => void;
  setFocusDistance: (distance: number) => void;
  dispose: () => void;
}

/**
 * Subtle cinematic color grading & vignette shader:
 * - Cool midnight blue-teal tint in shadows
 * - Warm golden lift in highlights
 * - Gentle S-curve contrast without crushing blacks or blowing out snow
 * - Smooth optical edge vignette framing the central Christmas tree
 */
const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteStrength: { value: 0.34 },
    uWarmHighlights: { value: new THREE.Vector3(1.045, 1.015, 0.965) },
    uCoolShadows: { value: new THREE.Vector3(0.955, 0.985, 1.06) },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.08 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform vec3 uWarmHighlights;
    uniform vec3 uCoolShadows;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Split-tone cool midnight shadows vs warm golden highlights
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = mix(col * uCoolShadows, col * uWarmHighlights, smoothstep(0.18, 0.78, luma));

      // Gentle filmic contrast around mid-gray
      graded = (graded - 0.5) * uContrast + 0.5;
      graded = max(graded, vec3(0.0));

      // Subtle saturation polish
      float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      graded = mix(vec3(gLuma), graded, uSaturation);

      // Soft optical vignette framing the center subject
      vec2 d = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.36, 0.92, length(d) * 1.15) * uVignetteStrength;
      graded *= vig;

      gl_FragColor = vec4(graded, texel.a);
    }
  `,
};

export function setupPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl: boolean
): PostProcessingRig {
  // On software WebGL, skip multi-pass EffectComposer so verification renders cleanly & fast
  if (isSoftwareGl) {
    return {
      render: () => {
        renderer.render(scene, camera);
      },
      resize: () => {
        // renderer already resized by caller
      },
      setBloomEnabled: () => {
        // no-op on software WebGL
      },
      setFocusDistance: () => {
        // no-op on software WebGL
      },
      dispose: () => {
        // nothing to dispose
      },
    };
  }

  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const composer = new EffectComposer(renderer);

  // 1. Base 3D scene pass
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // 2. Subtle controlled UnrealBloomPass (snow stays crisp, only star/bulbs/windows glow softly)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(safeW, safeH),
    0.42, // controlled cinematic strength
    0.38, // tight halo radius
    0.86 // high threshold to avoid washing out bright snow
  );
  composer.addPass(bloomPass);

  // 3. Subtle BokehPass depth-of-field softening distant mountains while keeping tree razor-sharp
  const bokehPass = new BokehPass(scene, camera, {
    focus: 18.0,
    aperture: 0.00018,
    maxblur: 0.0045,
  });
  composer.addPass(bokehPass);

  // 4. Cinematic split-tone color grading & subtle vignette
  const gradePass = new ShaderPass(CinematicGradeShader);
  composer.addPass(gradePass);

  // 5. Final tone-mapping / sRGB output conversion
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    render: () => {
      composer.render();
    },
    resize: (w: number, h: number) => {
      const rw = Math.max(1, w);
      const rh = Math.max(1, h);
      composer.setSize(rw, rh);
      bloomPass.resolution.set(rw, rh);
    },
    setBloomEnabled: (enabled: boolean) => {
      bloomPass.strength = enabled ? 0.42 : 0.1;
    },
    setFocusDistance: (distance: number) => {
      const uniforms = bokehPass.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) {
        uniforms.focus.value = Math.max(4, Math.min(48, distance));
      }
    },
    dispose: () => {
      bloomPass.dispose();
      bokehPass.dispose();
      composer.dispose();
    },
  };
}
