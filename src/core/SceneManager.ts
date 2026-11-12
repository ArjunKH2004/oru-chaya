import * as THREE from 'three';
import { Save } from './Save';

/** Renderer, scene, camera, environment-map refresh and resize handling. */
export class SceneManager {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envScene = new THREE.Scene();
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envTimer = 0;
  quality = Save.settings.quality;

  constructor(canvas: HTMLCanvasElement) {
    const q = this.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(Save.settings.fov, window.innerWidth / window.innerHeight, 0.03, 600);
    this.scene.add(this.camera);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    window.addEventListener('resize', () => this.resize());
  }
  get shadowSize() { return this.quality === 'low' ? 0 : this.quality === 'medium' ? 1024 : 2048; }
  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
  /** Re-bake a blurred sky environment so wet roads & steel pick up the current sky. */
  updateEnvironment(dt: number, skyMat: THREE.Material, force = false) {
    this.envTimer -= dt;
    if (this.envTimer > 0 && !force) return;
    this.envTimer = this.quality === 'low' ? 25 : 8;
    if (!this.envScene.children.length) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), skyMat);
      this.envScene.add(m);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x3a3226 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1; this.envScene.add(ground);
    }
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0.02);
    this.scene.environment = this.envRT.texture;
    old?.dispose();
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
