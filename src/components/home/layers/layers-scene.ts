/**
 * Exploded view of a Neoflam pot for the home page "layers" section.
 *
 * Plain three.js, loaded only when the section comes near the viewport. Nothing animates on its own:
 * the scene is drawn when the scroll progress changes (eased toward it over a few frames) or the box
 * resizes, so a page sitting still costs no battery.
 *
 * Parts, top to bottom: wooden knob, glass lid, ceramic coating (the inner shell), body.
 * `progress` 0 → 1 lifts them apart, turns the pot and walks the camera down past each part.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type PartId = "lid" | "knob" | "coating" | "body";
export const PART_ORDER: PartId[] = ["lid", "knob", "coating", "body"];

/** Where each part's marker sits on screen, in CSS pixels from the canvas' top left. */
export type Anchors = Record<PartId, { x: number; y: number; visible: boolean }>;

export type LayersScene = {
  /** 0 = assembled, 1 = fully exploded and walked through. `active` lifts that part a little. */
  setProgress: (progress: number, active: PartId | null) => void;
  dispose: () => void;
};

const SEG = 96;
const v = (x: number, y: number) => new THREE.Vector2(x, y);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (a: number, b: number, n: number) => {
  const t = clamp01((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const X_AXIS = new THREE.Vector3(1, 0, 0);

/* Pot proportions (scene units ≈ decimetres): 2 wide, 1.15 tall. */
const R = 1;
const H = 1.15;
const WALL = 0.045;

/** Height each part rises to when fully exploded. */
const LIFT: Record<PartId, number> = { body: 0, coating: 1.05, lid: 2.05, knob: 2.75 };
/** Explosion is staggered: the knob leaves first, the coating last. */
const EXPLODE_RANGE: Record<PartId, [number, number]> = {
  knob: [0.04, 0.26],
  lid: [0.06, 0.28],
  coating: [0.1, 0.32],
  body: [0, 1],
};
/**
 * Camera stops as [progress, look-at height, distance]. The middle four sit inside the section's
 * step ranges (knob, lid, coating, body), so each part is framed while its text is shown.
 */
const CAMERA_KEYS: [number, number, number][] = [
  [0, 0.7, 6.2],
  [0.24, 2.3, 12.5],
  [0.38, 3.95, 6.8],
  [0.54, 3.3, 7.6],
  [0.7, 1.75, 7.8],
  [0.85, 0.7, 7.4],
  [1, 2.3, 12.5],
];

/**
 * Where each marker sits, before lifting: x and z are fixed toward the viewer (not turning with the
 * pot), so a marker never slips behind it while the pot rotates.
 */
const ANCHOR: Record<PartId, THREE.Vector3> = {
  lid: new THREE.Vector3(-0.62, H + 0.16, 0.8),
  knob: new THREE.Vector3(0, H + 0.42, 0.22),
  coating: new THREE.Vector3(0.6, H * 0.62, 0.8),
  body: new THREE.Vector3(-0.7, H * 0.4, 1),
};

export function createLayersScene(
  canvas: HTMLCanvasElement,
  onAnchors: (anchors: Anchors) => void,
): LayersScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // Warm key light from the upper left, cool rim from behind: reads well on the dark section.
  scene.add(new THREE.HemisphereLight("#fff6ea", "#1a1712", 0.6));
  const key = new THREE.DirectionalLight("#ffffff", 2.2);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#cfe0ff", 1.4);
  rim.position.set(3, 2, -4);
  scene.add(rim);

  const mats = {
    body: new THREE.MeshStandardMaterial({ color: "#e6b3aa", roughness: 0.42, metalness: 0.05 }),
    coating: new THREE.MeshStandardMaterial({ color: "#f2ece2", roughness: 0.32, metalness: 0, side: THREE.DoubleSide }),
    base: new THREE.MeshStandardMaterial({ color: "#9a9ea2", roughness: 0.35, metalness: 0.8 }),
    glass: new THREE.MeshStandardMaterial({
      color: "#dfe9ec",
      roughness: 0.04,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    steel: new THREE.MeshStandardMaterial({ color: "#c9ccce", roughness: 0.22, metalness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: "#c08a55", roughness: 0.7 }),
  };

  const pot = new THREE.Group();
  scene.add(pot);
  const parts = {} as Record<PartId, THREE.Group>;
  for (const id of PART_ORDER) {
    parts[id] = new THREE.Group();
    pot.add(parts[id]);
  }

  /* Body: outer wall with a rolled lip, a steel disc underneath and two ear handles. */
  parts.body.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          v(0, 0.02),
          v(R - 0.12, 0.02),
          v(R - 0.02, 0.07),
          v(R, 0.18),
          v(R, H - 0.04),
          v(R + 0.035, H),
          v(R - WALL, H),
          v(R - WALL, 0.18),
          v(R - WALL - 0.08, WALL + 0.02),
          v(0, WALL + 0.02),
        ],
        SEG,
      ),
      mats.body,
    ),
    new THREE.Mesh(new THREE.CylinderGeometry(R - 0.2, R - 0.2, 0.02, SEG), mats.base),
  );
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 8, 24), mats.body);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(side * (R + 0.1), H - 0.22, 0);
    parts.body.add(ear);
  }

  /* Ceramic coating: a thin inner shell that lifts out of the body. */
  parts.coating.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          v(0, WALL + 0.025),
          v(R - WALL - 0.08, WALL + 0.025),
          v(R - WALL - 0.005, 0.19),
          v(R - WALL - 0.005, H - 0.005),
          v(R - WALL - 0.03, H - 0.005),
          v(R - WALL - 0.03, 0.2),
          v(R - WALL - 0.1, WALL + 0.05),
          v(0, WALL + 0.05),
        ],
        SEG,
      ),
      mats.coating,
    ),
  );

  /* Glass lid: a low dome with a steel rim. */
  const dome = new THREE.Mesh(
    new THREE.LatheGeometry(
      Array.from({ length: 24 }, (_, i) => {
        const t = i / 23;
        return v((R + 0.02) * Math.cos((t * Math.PI) / 2), H + 0.02 + 0.3 * Math.sin((t * Math.PI) / 2));
      }),
      SEG,
    ),
    mats.glass,
  );
  const lidRim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.025, 16, SEG), mats.steel);
  lidRim.rotation.x = Math.PI / 2;
  lidRim.position.y = H + 0.03;
  parts.lid.add(dome, lidRim);

  /* Wooden knob: a short stem and a rounded cap. */
  parts.knob.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [v(0, H + 0.3), v(0.09, H + 0.3), v(0.08, H + 0.38), v(0.2, H + 0.42), v(0.21, H + 0.48), v(0.15, H + 0.53), v(0, H + 0.545)],
        48,
      ),
      mats.wood,
    ),
  );

  /* Soft contact shadow under the pot, drawn once into a canvas texture. */
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const g = shadowCanvas.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);

  /* ---------- progress → pose ---------- */

  let target = 0;
  let shown = -1;
  let activeTarget: PartId | null = null;
  const pop: Record<PartId, number> = { lid: 0, knob: 0, coating: 0, body: 0 };
  let frame = 0;
  let width = 1;
  let height = 1;
  const tmp = new THREE.Vector3();
  const focus = new THREE.Vector3();

  function pose(p: number) {
    for (const id of PART_ORDER) {
      const [a, b] = EXPLODE_RANGE[id];
      parts[id].position.y = LIFT[id] * smooth(a, b, p) + pop[id] * 0.12;
    }
    // A slow half turn over the whole scroll, with a slight tilt toward the viewer.
    pot.rotation.y = -0.5 + p * Math.PI * 0.9;
    pot.rotation.x = 0.08;

    // Camera: frames the closed pot, pulls back while it opens, then stops at each part in turn.
    let k = 0;
    while (k < CAMERA_KEYS.length - 2 && p > CAMERA_KEYS[k + 1][0]) k++;
    const [p0, y0, d0] = CAMERA_KEYS[k];
    const [p1, y1, d1] = CAMERA_KEYS[k + 1];
    const t = smooth(p0, p1, p);
    const distance = lerp(d0, d1, t) * (width < 640 ? 1.3 : 1);
    focus.set(0, lerp(y0, y1, t), 0);
    camera.position.set(0, focus.y + 1.2, distance);
    camera.lookAt(focus);
  }

  function anchors(): Anchors {
    const out = {} as Anchors;
    for (const id of PART_ORDER) {
      tmp.copy(ANCHOR[id]);
      tmp.y += parts[id].position.y;
      tmp.applyAxisAngle(X_AXIS, pot.rotation.x);
      tmp.project(camera);
      out[id] = {
        x: ((tmp.x + 1) / 2) * width,
        y: ((1 - tmp.y) / 2) * height,
        visible: tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1,
      };
    }
    return out;
  }

  function draw() {
    renderer.render(scene, camera);
    onAnchors(anchors());
  }

  // Ease the shown progress toward the target, then stop until something changes.
  function tick() {
    frame = 0;
    const done = Math.abs(target - shown) < 0.0005;
    shown = done ? target : lerp(shown, target, 0.18);
    let settling = !done;
    for (const id of PART_ORDER) {
      const want = id === activeTarget ? 1 : 0;
      pop[id] = Math.abs(want - pop[id]) < 0.002 ? want : lerp(pop[id], want, 0.15);
      if (pop[id] !== want) settling = true;
    }
    pose(shown);
    draw();
    if (settling) frame = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const resize = new ResizeObserver(([entry]) => {
    width = Math.max(1, entry.contentRect.width);
    height = Math.max(1, entry.contentRect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    pose(shown < 0 ? target : shown);
    draw();
  });
  resize.observe(canvas);

  return {
    setProgress(progress, active) {
      target = clamp01(progress);
      activeTarget = active;
      if (shown < 0) shown = target;
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
      (shadow.material as THREE.Material).dispose();
      shadowTexture.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

