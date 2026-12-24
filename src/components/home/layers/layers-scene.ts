/**
 * Exploded view of a Neoflam FIKA stockpot for the home page "layers" section.
 *
 * Plain three.js, loaded only when the section comes near the viewport. Nothing animates on its own:
 * the scene is drawn when the scroll progress changes (eased toward it over a few frames) or the box
 * resizes, so a page sitting still costs no battery.
 *
 * Parts, top to bottom: wooden knob, glass lid with a silicone rim, ceramic coating (the inner shell),
 * sand coloured body with loop handles, induction base. Details follow Neoflam's own FIKA product sheet
 * (neoflam.com/en/product/view.php?idx=10050): sand colour, wooden knob, silicone lid rim,
 * "anti-corrosion induction" base. `progress` 0 → 1 lifts them apart, turns the pot and walks the
 * camera down past each part.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type PartId = "knob" | "lid" | "coating" | "body" | "base";
export const PART_ORDER: PartId[] = ["knob", "lid", "coating", "body", "base"];

/** Where each part's marker sits on screen, in CSS pixels from the canvas' top left. */
export type Anchors = Record<PartId, { x: number; y: number; visible: boolean }>;

export type LayersScene = {
  /** 0 = assembled, 1 = fully exploded and walked through. `active` lifts that part a little. */
  setProgress: (progress: number, active: PartId | null) => void;
  /**
   * Where the pot sits in the canvas: `centerX` is its centre as a fraction of the width, `span` the
   * share of the width its framed width may take. Defaults (0.5, 1) centre it and fill the canvas.
   */
  setFrame: (centerX: number, span: number) => void;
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
const TILT = 0.08; // the pot leans a little toward the viewer

/* Pot proportions (scene units ≈ decimetres): 2 wide at the rim, 1.15 tall, narrower at the foot like the real pot. */
const R = 1;
const H = 1.15;
const WALL = 0.045;
const FOOT = 0.86; // radius the wall would have at the table
const CORNER = 0.2; // rounding between the wall and the bottom
const BOTTOM = 0.03; // the body stands on the induction base
/** Outer radius of the slanted wall at a height. */
const wallAt = (y: number) => FOOT + (R - FOOT) * (y / H);

/** Bottom edge of a pot shell, from its flat floor up into the wall. `inset` is how far inside the outer wall it lies. */
function corner(inset: number, floor: number) {
  const top = floor + CORNER;
  const curve = new THREE.QuadraticBezierCurve(
    v(wallAt(floor) - inset - CORNER, floor),
    v(wallAt(floor) - inset, floor),
    v(wallAt(top) - inset, top),
  );
  return curve.getPoints(10);
}

/** Height each part rises to when fully exploded. The base stays on the table. */
const LIFT: Record<PartId, number> = { base: 0, body: 0.6, coating: 1.65, lid: 2.65, knob: 3.35 };
/** Explosion is staggered: the knob leaves first, the body last. */
const EXPLODE_RANGE: Record<PartId, [number, number]> = {
  knob: [0.04, 0.26],
  lid: [0.06, 0.28],
  coating: [0.1, 0.3],
  body: [0.12, 0.32],
  base: [0, 1],
};
/**
 * Camera stops as [progress, look-at height, distance]. The middle five sit inside the section's
 * step ranges (knob, lid, coating, body, base), so each part is framed while its text is shown.
 */
const CAMERA_KEYS: [number, number, number][] = [
  [0, 0.55, 8.2],
  [0.24, 2.6, 14],
  [0.365, 4.85, 6.8],
  [0.495, 4.0, 7.6],
  [0.625, 2.3, 7.8],
  [0.755, 1.25, 7.6],
  [0.875, 0.2, 7],
  [1, 2.6, 14],
];

/**
 * Half the width the camera always keeps in frame, in scene units: the pot with its handles
 * (R + 0.24) plus room around it. On narrow stages the camera backs off so nothing is cut at the edges.
 */
const FIT_HALF_WIDTH = 1.7;

/**
 * Where each marker sits, before lifting: x and z are fixed toward the viewer (not turning with the
 * pot), so a marker never slips behind it while the pot rotates.
 */
const ANCHOR: Record<PartId, THREE.Vector3> = {
  lid: new THREE.Vector3(0.62, H + 0.1, 0.8),
  knob: new THREE.Vector3(0.1, H + 0.16, 0.16),
  coating: new THREE.Vector3(0.55, H * 0.62, 0.73),
  body: new THREE.Vector3(0.65, H * 0.4, 0.66),
  base: new THREE.Vector3(0.4, 0.03, 0.6),
};

export function createLayersScene(
  canvas: HTMLCanvasElement,
  onAnchors: (anchors: Anchors) => void,
): LayersScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  // The studio environment alone washes the sand colour out to white; keep it soft.
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // Warm key light from the upper left, cool rim from behind: reads well on the dark section.
  scene.add(new THREE.HemisphereLight("#fff6ea", "#1a1712", 0.6));
  const key = new THREE.DirectionalLight("#fff4e6", 1.7);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#cfe0ff", 1.4);
  rim.position.set(3, 2, -4);
  scene.add(rim);

  // FIKA "sand colour" (matte warm off white) outside, warm tan ceramic inside, pale beech knob.
  const baseTexture = dotPattern();
  const woodTexture = woodGrain();
  const mats = {
    body: new THREE.MeshStandardMaterial({ color: "#d8d2c7", roughness: 0.8, metalness: 0 }),
    coating: new THREE.MeshStandardMaterial({ color: "#bea283", roughness: 0.55, metalness: 0, side: THREE.DoubleSide }),
    base: new THREE.MeshStandardMaterial({ color: "#e4ded3", roughness: 0.45, metalness: 0.1, map: baseTexture }),
    baseEdge: new THREE.MeshStandardMaterial({ color: "#d9d3c8", roughness: 0.45, metalness: 0.1 }),
    silicone: new THREE.MeshStandardMaterial({ color: "#cdc7bc", roughness: 0.8, metalness: 0 }),
    glass: new THREE.MeshStandardMaterial({
      color: "#7f8584",
      roughness: 0.05,
      metalness: 0.4,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    steel: new THREE.MeshStandardMaterial({ color: "#d4d6d8", roughness: 0.2, metalness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: "#ffffff", map: woodTexture, roughness: 0.62 }),
  };

  const pot = new THREE.Group();
  scene.add(pot);
  const parts = {} as Record<PartId, THREE.Group>;
  for (const id of PART_ORDER) {
    parts[id] = new THREE.Group();
    pot.add(parts[id]);
  }

  /* Body: a wall that narrows towards the rounded bottom, and a flat rim the lid sits on (one piece). */
  const bodyProfile = [
    v(0, BOTTOM),
    ...corner(0, BOTTOM),
    v(wallAt(H - 0.015), H - 0.015),
    v(R - 0.012, H),
    v(R - WALL + 0.008, H),
    v(R - WALL, H - 0.012),
    ...corner(WALL, WALL + 0.02).reverse(),
    v(0, WALL + 0.02),
  ];
  parts.body.add(new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, SEG), mats.body));

  /* Handles: FIKA's flat, squared loop handles, cast in the body colour just below the rim. */
  const handleShape = roundedRect(R - 0.045, -0.2, R + 0.24, 0.2, 0.07);
  handleShape.holes.push(roundedRect(R + 0.03, -0.125, R + 0.165, 0.125, 0.035));
  const handleGeometry = new THREE.ExtrudeGeometry(handleShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 12,
  });
  for (const turn of [0, Math.PI]) {
    const handle = new THREE.Mesh(handleGeometry, mats.body);
    handle.rotation.x = Math.PI / 2; // shape plane → horizontal, extruded downward
    handle.position.y = H - 0.1;
    const side = new THREE.Group();
    side.rotation.y = turn;
    side.add(handle);
    parts.body.add(side);
  }

  /* Induction base: a disc with Neoflam's dotted pattern, in the body colour. */
  const BASE_R = wallAt(BOTTOM) - CORNER; // as wide as the flat part of the bottom, so it does not stick out
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(BASE_R, BASE_R, BOTTOM, SEG), [
    mats.baseEdge,
    mats.base,
    mats.baseEdge,
  ]);
  baseDisc.position.y = BOTTOM / 2;
  parts.base.add(baseDisc);

  /* Ceramic coating: a thin inner shell that lifts out of the body. */
  parts.coating.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          v(0, WALL + 0.025),
          ...corner(WALL + 0.005, WALL + 0.025),
          v(R - WALL - 0.005, H - 0.005),
          v(R - WALL - 0.03, H - 0.005),
          ...corner(WALL + 0.03, WALL + 0.05).reverse(),
          v(0, WALL + 0.05),
        ],
        SEG,
      ),
      mats.coating,
    ),
  );

  /* Glass lid: a flat tinted glass panel held in a sand coloured silicone rim, with a small steam vent. */
  const GLASS_Y = H + 0.05;
  const GLASS_T = 0.012;
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.04, R - 0.04, GLASS_T, SEG), mats.glass);
  dome.position.y = GLASS_Y;
  const lidRim = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        v(R - 0.05, H + 0.075),
        v(R - 0.005, H + 0.07),
        v(R + 0.012, H + 0.045),
        v(R + 0.012, H + 0.012),
        v(R - 0.01, H),
        v(R - 0.07, H - 0.005),
        v(R - 0.07, H + 0.03),
        v(R - 0.05, H + 0.075),
      ],
      SEG,
    ),
    mats.silicone,
  );
  const ventX = 0.48;
  const ventZ = -0.3;
  const vent = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.009, 10, 24), mats.steel);
  vent.rotation.x = Math.PI / 2;
  vent.position.set(ventX, GLASS_Y + GLASS_T / 2 + 0.004, ventZ);
  parts.lid.add(dome, lidRim, vent);

  /* Wooden knob: a short solid block, a little wider at the top, with softened edges, on a small steel washer. */
  const KNOB_Y = GLASS_Y + GLASS_T / 2;
  const KNOB_H = 0.2;
  const knobProfile = [
    v(0, KNOB_Y),
    v(0.138, KNOB_Y),
    v(0.146, KNOB_Y + 0.008),
    v(0.174, KNOB_Y + KNOB_H - 0.028),
    v(0.174, KNOB_Y + KNOB_H - 0.016),
    v(0.169, KNOB_Y + KNOB_H - 0.006),
    v(0.158, KNOB_Y + KNOB_H),
    v(0, KNOB_Y + KNOB_H + 0.004),
  ];
  const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 32), mats.steel);
  washer.position.y = KNOB_Y; // half of it shows under the knob once that lifts off
  parts.knob.add(new THREE.Mesh(new THREE.LatheGeometry(knobProfile, 48), mats.wood), washer);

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
    new THREE.PlaneGeometry(2.8, 2.8),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2 + TILT; // leans with the pot, or it would cut through the base plate
  shadow.position.y = -0.004;
  scene.add(shadow);

  /* ---------- progress → pose ---------- */

  let target = 0;
  let shown = -1;
  let activeTarget: PartId | null = null;
  const pop: Record<PartId, number> = { knob: 0, lid: 0, coating: 0, body: 0, base: 0 };
  let frame = 0;
  let width = 1;
  let height = 1;
  let frameX = 0.5;
  let frameSpan = 1;
  const tmp = new THREE.Vector3();
  const focus = new THREE.Vector3();

  function pose(p: number) {
    for (const id of PART_ORDER) {
      const [a, b] = EXPLODE_RANGE[id];
      parts[id].position.y = LIFT[id] * smooth(a, b, p) + pop[id] * 0.12;
    }
    // A slow half turn over the whole scroll, with a slight tilt toward the viewer.
    pot.rotation.y = -0.22 + p * Math.PI * 0.9;
    pot.rotation.x = TILT;

    // Camera: frames the closed pot, pulls back while it opens, then stops at each part in turn.
    let k = 0;
    while (k < CAMERA_KEYS.length - 2 && p > CAMERA_KEYS[k + 1][0]) k++;
    const [p0, y0, d0] = CAMERA_KEYS[k];
    const [p1, y1, d1] = CAMERA_KEYS[k + 1];
    const t = smooth(p0, p1, p);
    // Back off on narrow stages (tall phone strip, the desktop column) so the handles stay in frame.
    const fit = FIT_HALF_WIDTH / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * frameSpan);
    const distance = Math.max(lerp(d0, d1, t), fit);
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

  // Slide the image sideways (the pot keeps its perspective) so it sits at `frameX` of the width.
  function applyFrame() {
    camera.setViewOffset(width, height, (0.5 - frameX) * width, 0, width, height);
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
    applyFrame();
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
    setFrame(centerX, span) {
      if (centerX === frameX && span === frameSpan) return;
      frameX = centerX;
      frameSpan = span;
      applyFrame();
      pose(shown < 0 ? target : shown);
      draw();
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
      baseTexture.dispose();
      woodTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

/** Neoflam's dotted base pattern (rings of small dots around a plain centre), drawn once. */
function dotPattern() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "rgba(0,0,0,0.24)";
  const mid = size / 2;
  for (let ring = 0; ring < 7; ring++) {
    const r = 70 + ring * 26;
    const n = Math.round((2 * Math.PI * r) / 24);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.2;
      g.beginPath();
      g.arc(mid + Math.cos(a) * r, mid + Math.sin(a) * r, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = "rgba(0,0,0,0.16)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(mid, mid, 48, 0, Math.PI * 2);
  g.stroke();
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

/** Pale beech grain for the knob: fine streaks running up the knob (lathe v), drawn once. */
function woodGrain() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#cf9f6e";
  g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) {
    const x = rnd() * c.width;
    const w = 0.6 + rnd() * 2.4;
    g.fillStyle = rnd() > 0.5 ? `rgba(120,70,30,${0.08 + rnd() * 0.14})` : `rgba(255,230,190,${0.08 + rnd() * 0.12})`;
    g.fillRect(x, 0, w, c.height);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}
