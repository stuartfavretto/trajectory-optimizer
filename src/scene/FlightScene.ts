import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ShotResult, TrajectorySample } from '../physics/types';
import { distanceFactor, distanceUnit, format, type UnitSystem } from '../ui/display';

export type CameraView = 'broadcast' | 'side' | 'top';

export interface OptimalFlightPreview {
  optimal: ShotResult;
  lower: ShotResult;
  upper: ShotResult;
}

const toWorld = (pos: { x: number; y: number; z: number }, yOffset = 0) =>
  new THREE.Vector3(pos.x, pos.z + yOffset, pos.y);

function flightCurvePoints(result: ShotResult, segments = 80): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const sample of result.samples) {
    if (sample.phase !== 'flight') break;
    points.push(toWorld(sample.pos));
  }
  const landing = toWorld(result.landing);
  if (points.length === 0 || points[points.length - 1].distanceTo(landing) > 1e-6) {
    points.push(landing);
  }
  if (points.length < 2) return points;
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  return curve.getPoints(segments);
}

function createGroundTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.62,
  );
  gradient.addColorStop(0, '#1d5d3c');
  gradient.addColorStop(0.5, '#123e28');
  gradient.addColorStop(0.82, '#0b2919');
  gradient.addColorStop(1, '#06170e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 40) {
    ctx.fillStyle = Math.floor(x / 40) % 2 === 0 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.028)';
    ctx.fillRect(x, 0, 20, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createBallTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  ctx.fillStyle = '#f5f8f2';
  ctx.fillRect(0, 0, size, size);

  const spacing = 27;
  for (let row = 0; row * spacing < size + spacing; row++) {
    const offset = row % 2 === 0 ? 0 : spacing / 2;
    for (let col = -1; col * spacing < size + spacing; col++) {
      const cx = col * spacing + offset;
      const cy = row * spacing;
      const dimple = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 9);
      dimple.addColorStop(0, 'rgba(105,120,105,0.55)');
      dimple.addColorStop(0.7, 'rgba(160,172,158,0.25)');
      dimple.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = dimple;
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function makeTextSprite(text: string, color = '#bff3d4'): THREE.Sprite {
  const fontSize = 46;
  const font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) throw new Error('Canvas 2D unavailable');
  measure.font = font;
  const textWidth = Math.ceil(measure.measureText(text).width);
  const padX = 20;
  const padY = 12;

  const canvas = document.createElement('canvas');
  canvas.width = textWidth + padX * 2;
  canvas.height = fontSize + padY * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  const worldPerPixel = 0.026;
  sprite.scale.set(canvas.width * worldPerPixel, canvas.height * worldPerPixel, 1);
  return sprite;
}

function disposeMaterial(material: THREE.Material) {
  const textured = material as THREE.Material & { map?: THREE.Texture | null };
  textured.map?.dispose();
  material.dispose();
}

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    const geometry = (child as THREE.Mesh).geometry;
    geometry?.dispose();
    const material = (child as THREE.Mesh).material;
    if (Array.isArray(material)) material.forEach(disposeMaterial);
    else if (material) disposeMaterial(material);
  });
}

function clearGroup(group: THREE.Group) {
  for (const child of [...group.children]) {
    group.remove(child);
    disposeObject(child);
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class FlightScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;
  private observer: ResizeObserver;

  private shot: ShotResult | null = null;
  private optimalPreview: OptimalFlightPreview | null = null;
  private units: UnitSystem = 'imperial';
  private samples: TrajectorySample[] = [];
  private duration = 0;
  private time = 0;
  private playing = false;
  private playbackSpeed = 1;
  private view: CameraView = 'broadcast';

  private ball: THREE.Mesh;
  private shadow: THREE.Mesh;
  private trail: THREE.Line;
  private trailPoints: THREE.Vector3[] = [];
  private spinAxis = new THREE.Vector3(0, 1, 0);

  private trajectoryGroup = new THREE.Group();
  private optimalGroup = new THREE.Group();
  private markerGroup = new THREE.Group();
  private landingGroup = new THREE.Group();
  private distanceLabels: THREE.Sprite[] = [];

  private lastProgress = 0;

  onProgress?: (time: number, duration: number) => void;
  onEnd?: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = container.clientWidth || 900;
    const height = container.clientHeight || 500;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x08130d, 0.0011);

    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.5, 8000);
    this.camera.position.set(-80, 60, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 2600;
    this.controls.target.set(120, 20, 0);

    const hemisphere = new THREE.HemisphereLight(0xcdeedd, 0x0a1f14, 1.45);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xfff3d0, 2.1);
    sun.position.set(-160, 320, 140);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x4fd6a0, 0.7);
    rim.position.set(240, 90, -210);
    this.scene.add(rim);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2600, 2600),
      new THREE.MeshStandardMaterial({
        map: createGroundTexture(),
        roughness: 0.96,
        metalness: 0,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(2600, 52, 0x2e7a52, 0x1a4a31);
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.2;
    grid.position.y = 0.02;
    this.scene.add(grid);

    const teeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.9, 48),
      new THREE.MeshBasicMaterial({
        color: 0xd6ffe6,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
      }),
    );
    teeRing.rotation.x = -Math.PI / 2;
    teeRing.position.y = 0.05;
    this.scene.add(teeRing);

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 48, 32),
      new THREE.MeshStandardMaterial({
        map: createBallTexture(),
        roughness: 0.36,
        metalness: 0.04,
        emissive: 0x153a26,
        emissiveIntensity: 0.25,
      }),
    );
    this.ball.position.set(0, 1.6, 0);
    this.scene.add(this.ball);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 32),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.06;
    this.scene.add(this.shadow);

    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(140 * 3), 3),
    );
    trailGeometry.setDrawRange(0, 0);
    this.trail = new THREE.Line(
      trailGeometry,
      new THREE.LineBasicMaterial({
        color: 0xe8fff2,
        transparent: true,
        opacity: 0.7,
      }),
    );
    this.trail.frustumCulled = false;
    this.scene.add(this.trail);

    this.scene.add(
      this.trajectoryGroup,
      this.optimalGroup,
      this.markerGroup,
      this.landingGroup,
    );

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);

    this.animate();
  }

  setShot(result: ShotResult, units: UnitSystem) {
    this.shot = result;
    this.units = units;
    this.samples = result.samples;
    this.duration = Math.max(
      0.01,
      result.samples[result.samples.length - 1]?.t ?? result.totalTime,
    );
    this.time = 0;
    this.playing = true;
    this.trailPoints = [];
    this.trail.geometry.setDrawRange(0, 0);

    this.rebuildTrajectory(result);
    this.rebuildMarkers(result);
    this.rebuildLanding(result);
    this.applyView();
    this.updateBall(0);
    this.emitProgress(true);
  }

  setOptimal(preview: OptimalFlightPreview | null) {
    this.optimalPreview = preview;
    this.rebuildOptimal();
    if (this.shot) {
      this.rebuildMarkers(this.shot);
      this.applyView();
    }
  }

  play() {
    if (this.time >= this.duration) {
      this.time = 0;
      this.trailPoints = [];
    }
    this.playing = true;
  }

  pause() {
    this.playing = false;
  }

  setPlaying(playing: boolean) {
    if (playing) this.play();
    else this.pause();
  }

  replay() {
    this.time = 0;
    this.trailPoints = [];
    this.updateBall(0);
    this.playing = true;
    this.emitProgress(true);
  }

  seek(time: number) {
    this.time = Math.min(Math.max(time, 0), this.duration);
    this.trailPoints = [];
    this.updateBall(0);
    this.emitProgress(true);
  }

  setSpeed(speed: number) {
    this.playbackSpeed = speed;
  }

  setView(view: CameraView) {
    this.view = view;
    this.applyView();
  }

  private resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.applyView();
  }

  private applyView() {
    if (!this.shot || this.samples.length === 0) return;

    // Frame the complete trajectory (and optimal preview when shown) so the shot
    // fills the viewport at any aspect ratio.
    const framed = this.optimalPreview
      ? [
          this.samples,
          this.optimalPreview.optimal.samples,
          this.optimalPreview.lower.samples,
          this.optimalPreview.upper.samples,
        ]
      : [this.samples];
    const box = new THREE.Box3();
    for (const list of framed) {
      for (const sample of list) box.expandByPoint(toWorld(sample.pos));
    }
    const center = box.getCenter(new THREE.Vector3());

    const back =
      this.view === 'side'
        ? new THREE.Vector3(0.04, 0.2, 1)
        : this.view === 'top'
          ? new THREE.Vector3(0.0001, 1, 0.0001)
          : new THREE.Vector3(-0.1, 0.28, 1);
    back.normalize();

    const upBase =
      this.view === 'top'
        ? new THREE.Vector3(0, 0, -1)
        : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(upBase, back).normalize();
    const up = new THREE.Vector3().crossVectors(back, right).normalize();
    const forward = back.clone().negate();

    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const tanH = tanV * this.camera.aspect;

    let distance = 0;
    const rel = new THREE.Vector3();
    for (const list of framed) {
      for (const sample of list) {
        rel.subVectors(toWorld(sample.pos), center);
        const depth = rel.dot(forward);
        distance = Math.max(
          distance,
          Math.abs(rel.dot(right)) / tanH - depth,
          Math.abs(rel.dot(up)) / tanV - depth,
        );
      }
    }

    distance = Math.max(distance * 1.14, 14);
    this.camera.up.copy(up);
    this.camera.position.copy(center).addScaledVector(back, distance);
    this.camera.lookAt(center);
    this.camera.near = Math.max(0.2, distance * 0.002);
    this.camera.far = distance * 4 + 4000;
    this.camera.updateProjectionMatrix();

    this.controls.target.copy(center);
    this.controls.update();

    for (const label of this.distanceLabels) {
      label.visible = this.view !== 'side';
    }
  }

  private rebuildTrajectory(result: ShotResult) {
    clearGroup(this.trajectoryGroup);
    const samples = result.samples;
    if (samples.length < 2) return;

    const stride = Math.max(1, Math.ceil(samples.length / 480));
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < samples.length; i += stride) {
      points.push(toWorld(samples[i].pos));
    }
    const last = samples[samples.length - 1];
    if (points[points.length - 1].distanceTo(toWorld(last.pos)) > 1e-6) {
      points.push(toWorld(last.pos));
    }

    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');

    const glow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.min(900, points.length * 2), 0.58, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0x3ce49a,
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    this.trajectoryGroup.add(glow);

    const geometry = new THREE.TubeGeometry(
      curve,
      Math.min(900, points.length * 2),
      0.22,
      8,
      false,
    );
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const low = new THREE.Color('#7affce');
    const high = new THREE.Color('#ffe99b');
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const height = Math.max(0, position.getY(i));
      const t = Math.min(1, height / Math.max(result.apex, 1));
      color.copy(low).lerp(high, t);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const tube = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    this.trajectoryGroup.add(tube);
  }

  private rebuildOptimal() {
    clearGroup(this.optimalGroup);
    const preview = this.optimalPreview;
    if (!preview) return;

    const segments = 80;
    const lowerPts = flightCurvePoints(preview.lower, segments);
    const upperPts = flightCurvePoints(preview.upper, segments);
    if (lowerPts.length < 2 || upperPts.length < 2) return;

    const count = Math.min(lowerPts.length, upperPts.length) - 1;
    const vertices = new Float32Array(count * 6 * 3);
    for (let i = 0; i < count; i++) {
      const l0 = lowerPts[i];
      const u0 = upperPts[i];
      const l1 = lowerPts[i + 1];
      const u1 = upperPts[i + 1];

      const offset = i * 18;
      vertices[offset] = l0.x;
      vertices[offset + 1] = l0.y;
      vertices[offset + 2] = l0.z;
      vertices[offset + 3] = u0.x;
      vertices[offset + 4] = u0.y;
      vertices[offset + 5] = u0.z;
      vertices[offset + 6] = l1.x;
      vertices[offset + 7] = l1.y;
      vertices[offset + 8] = l1.z;

      vertices[offset + 9] = u0.x;
      vertices[offset + 10] = u0.y;
      vertices[offset + 11] = u0.z;
      vertices[offset + 12] = u1.x;
      vertices[offset + 13] = u1.y;
      vertices[offset + 14] = u1.z;
      vertices[offset + 15] = l1.x;
      vertices[offset + 16] = l1.y;
      vertices[offset + 17] = l1.z;
    }

    const ribbonGeometry = new THREE.BufferGeometry();
    ribbonGeometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    const ribbon = new THREE.Mesh(
      ribbonGeometry,
      new THREE.MeshBasicMaterial({
        color: 0x46e6b8,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.optimalGroup.add(ribbon);

    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x6ff0b8,
      transparent: true,
      opacity: 0.55,
    });
    this.optimalGroup.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(lowerPts), edgeMaterial),
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(upperPts), edgeMaterial.clone()),
    );

    const minCarry = Math.max(0.5, Math.min(preview.lower.carry, preview.upper.carry));
    const maxCarry = Math.max(minCarry + 1.2, preview.lower.carry, preview.upper.carry);
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(minCarry, maxCarry, 48, 1, -0.1, 0.2),
      new THREE.MeshBasicMaterial({
        color: 0x46e6b8,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    arc.rotation.x = -Math.PI / 2;
    arc.position.y = 0.055;
    this.optimalGroup.add(arc);

    const carry = toWorld(preview.optimal.landing);
    const carryRing = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.35, 44),
      new THREE.MeshBasicMaterial({
        color: 0x7df0b6,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    carryRing.rotation.x = -Math.PI / 2;
    carryRing.position.set(carry.x, 0.065, carry.z);
    this.optimalGroup.add(carryRing);
  }

  private rebuildMarkers(result: ShotResult) {
    clearGroup(this.markerGroup);
    this.distanceLabels = [];
    const step = this.units === 'imperial' ? 45.72 : 50;
    const stepLabel = 50;
    const maxDistance = Math.max(
      result.total,
      this.optimalPreview?.optimal.total ?? 0,
      this.optimalPreview?.upper.total ?? 0,
    );
    const max = Math.max(step, Math.ceil(maxDistance / step) * step);
    const span = 16;

    for (let distance = step; distance <= max + 1e-6; distance += step) {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(distance, 0.04, -span),
          new THREE.Vector3(distance, 0.04, span),
        ]),
        new THREE.LineBasicMaterial({
          color: 0x2f7a52,
          transparent: true,
          opacity: 0.5,
        }),
      );
      this.markerGroup.add(line);

      const label = makeTextSprite(
        `${format((distance / step) * stepLabel, 0)} ${distanceUnit(this.units)}`,
        '#9fd8b8',
      );
      label.position.set(distance, 1.2, 6);
      this.markerGroup.add(label);
      this.distanceLabels.push(label);
    }

    const targetLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.05, 0),
        new THREE.Vector3(max, 0.05, 0),
      ]),
      new THREE.LineDashedMaterial({
        color: 0x9fe6c0,
        transparent: true,
        opacity: 0.3,
        dashSize: 4,
        gapSize: 4,
      }),
    );
    targetLine.computeLineDistances();
    this.markerGroup.add(targetLine);
  }

  private rebuildLanding(result: ShotResult) {
    clearGroup(this.landingGroup);

    const carry = toWorld(result.landing);
    const carryRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffd479,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    carryRing.rotation.x = -Math.PI / 2;
    carryRing.position.set(carry.x, 0.07, carry.z);
    this.landingGroup.add(carryRing);

    const carryLabel = makeTextSprite(
      `carry ${format(result.carry * distanceFactor(this.units), 0)} ${distanceUnit(this.units)}`,
      '#ffe6b0',
    );
    carryLabel.position.set(carry.x, 9, carry.z);
    this.landingGroup.add(carryLabel);

    const rest = toWorld(result.rest);
    const restRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2, 40),
      new THREE.MeshBasicMaterial({
        color: 0x6ff0aa,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    restRing.rotation.x = -Math.PI / 2;
    restRing.position.set(rest.x, 0.07, rest.z);
    this.landingGroup.add(restRing);

    const restLabel = makeTextSprite(
      `total ${format(result.total * distanceFactor(this.units), 0)} ${distanceUnit(this.units)}`,
      '#bff3d4',
    );
    restLabel.position.set(rest.x, 2.6, rest.z);
    this.landingGroup.add(restLabel);
  }

  private sampleAt(time: number): TrajectorySample {
    const samples = this.samples;
    if (samples.length === 0) {
      return {
        t: time,
        pos: { x: 0, y: 0, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        spin: { x: 0, y: 0, z: 0 },
        phase: 'flight',
      };
    }
    if (time <= samples[0].t) return samples[0];
    const last = samples[samples.length - 1];
    if (time >= last.t) return last;

    let low = 0;
    let high = samples.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (samples[mid].t <= time) low = mid;
      else high = mid;
    }
    const a = samples[low];
    const b = samples[high];
    const span = b.t - a.t || 1;
    const t = (time - a.t) / span;

    return {
      t: time,
      pos: {
        x: lerp(a.pos.x, b.pos.x, t),
        y: lerp(a.pos.y, b.pos.y, t),
        z: lerp(a.pos.z, b.pos.z, t),
      },
      vel: {
        x: lerp(a.vel.x, b.vel.x, t),
        y: lerp(a.vel.y, b.vel.y, t),
        z: lerp(a.vel.z, b.vel.z, t),
      },
      spin: {
        x: lerp(a.spin.x, b.spin.x, t),
        y: lerp(a.spin.y, b.spin.y, t),
        z: lerp(a.spin.z, b.spin.z, t),
      },
      phase: a.phase,
    };
  }

  private updateBall(dt: number) {
    const sample = this.sampleAt(this.time);
    const position = toWorld(sample.pos, 1.6);
    this.ball.position.copy(position);

    const apex = Math.max(this.shot?.apex ?? 30, 1);
    const scale = THREE.MathUtils.clamp(
      1 - (Math.max(0, sample.pos.z) / apex) * 0.62,
      0.34,
      1,
    );
    this.shadow.position.set(position.x, 0.06, position.z);
    this.shadow.scale.set(scale, scale, 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.3 * scale;

    const spinLength = Math.hypot(sample.spin.x, sample.spin.y, sample.spin.z);
    if (spinLength > 1e-3 && dt > 0) {
      this.spinAxis.set(sample.spin.x, sample.spin.z, sample.spin.y).normalize();
      const angle = Math.min(spinLength * dt * 0.018, 0.45);
      this.ball.rotateOnWorldAxis(this.spinAxis, angle);
    }

    if (this.playing) {
      this.trailPoints.push(position.clone());
      if (this.trailPoints.length > 140) this.trailPoints.shift();
      const attribute = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = attribute.array as Float32Array;
      for (let i = 0; i < this.trailPoints.length; i++) {
        const point = this.trailPoints[i];
        array[i * 3] = point.x;
        array[i * 3 + 1] = point.y;
        array[i * 3 + 2] = point.z;
      }
      attribute.needsUpdate = true;
      this.trail.geometry.setDrawRange(0, this.trailPoints.length);
    }
  }

  private emitProgress(force = false) {
    const now = performance.now();
    if (!force && now - this.lastProgress < 90) return;
    this.lastProgress = now;
    this.onProgress?.(this.time, this.duration);
  }

  private animate = () => {
    this.raf = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.playing && this.duration > 0) {
      const previous = this.time;
      this.time = Math.min(this.duration, this.time + dt * this.playbackSpeed);
      this.updateBall(this.time - previous);
      if (this.time >= this.duration) {
        this.playing = false;
        this.onEnd?.();
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.emitProgress();
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.controls.dispose();
    clearGroup(this.trajectoryGroup);
    clearGroup(this.optimalGroup);
    clearGroup(this.markerGroup);
    clearGroup(this.landingGroup);
    this.scene.traverse((child) => {
      const geometry = (child as THREE.Mesh).geometry;
      geometry?.dispose();
      const material = (child as THREE.Mesh).material;
      if (Array.isArray(material)) material.forEach(disposeMaterial);
      else if (material) disposeMaterial(material);
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
