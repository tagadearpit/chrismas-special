import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface LightingRig {
  hemiLight: THREE.HemisphereLight;
  moonKeyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  update: (ambience: number) => void;
  dispose: () => void;
}

export function setupLightingAndEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): LightingRig {
  // Deep midnight-blue horizon color matched with exponential fog
  const horizonColor = new THREE.Color('#071022');
  scene.background = horizonColor;
  const fog = new THREE.FogExp2('#091329', 0.0175);
  scene.fog = fog;

  // Mandatory RoomEnvironment + PMREMGenerator for crisp glossy/metallic ornament reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.36;
  pmremGenerator.dispose();

  // Cool winter night sky/snow bounce HemisphereLight
  const hemiLight = new THREE.HemisphereLight('#476cb3', '#101a30', 0.46);
  scene.add(hemiLight);

  // Soft moonlight Directional Key Light (single shadow caster)
  const moonKeyLight = new THREE.DirectionalLight('#9ac0ff', 0.96);
  moonKeyLight.position.set(22, 32, -16);
  moonKeyLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    moonKeyLight.shadow.mapSize.set(2048, 2048);
    const d = 28;
    moonKeyLight.shadow.camera.left = -d;
    moonKeyLight.shadow.camera.right = d;
    moonKeyLight.shadow.camera.top = d;
    moonKeyLight.shadow.camera.bottom = -d;
    moonKeyLight.shadow.camera.near = 2;
    moonKeyLight.shadow.camera.far = 75;
    moonKeyLight.shadow.bias = -0.0005;
    moonKeyLight.shadow.normalBias = 0.025;
  }
  scene.add(moonKeyLight);

  // Subtle icy front-left rim light separating tree & cottages from midnight sky
  const rimLight = new THREE.DirectionalLight('#6f99e0', 0.56);
  rimLight.position.set(-18, 16, 20);
  scene.add(rimLight);

  return {
    hemiLight,
    moonKeyLight,
    rimLight,
    fog,
    update: (ambience: number) => {
      const m = 0.38 + 0.62 * ambience;
      hemiLight.intensity = 0.46 * m;
      moonKeyLight.intensity = 0.96 * m;
      rimLight.intensity = 0.56 * m;
      scene.environmentIntensity = 0.2 + 0.18 * ambience;
    },
    dispose: () => {
      envTex.dispose();
    },
  };
}
