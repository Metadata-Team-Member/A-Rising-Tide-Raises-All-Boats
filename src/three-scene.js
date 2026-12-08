// three.js renderer. It draws whatever sceneAt() says and keeps no story
// state of its own, so any frame can be drawn in any order.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MODELS } from "./models.js";
import { PLACES, LEAK_AT, BLOCKERS, blockerStatus, clamp01, smooth, surfaceAt as profileAt } from "./timeline.js";
import { ICONS, PLACE_ICON } from "./icons.js";

const CELL = 1.0;
const DEPTH = 0.8;
const HEIGHT = 1.25;
const BASE = 0.06;
const FRONT = DEPTH / 2;
const RIM = BASE + HEIGHT;
const X = (x) => (x - 2.5) * CELL;
const Y = (y) => BASE + y * HEIGHT;
const TRAY = { x: X(LEAK_AT.x) + 0.06, z: FRONT + 0.36 };
const BOAT_SCALE = 1.3;

export function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch (err) {
    return false;
  }
}

const fract = (v) => v - Math.floor(v);
const DIVER_SIZE = 0.48;
const JET_SIZE = 0.7;
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

function gradientMap() {
  const data = new Uint8Array([96, 96, 96, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

async function parseAll() {
  const loader = new GLTFLoader();
  const entries = await Promise.all(
    Object.entries(MODELS).map(async ([name, bytes]) => {
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const gltf = await loader.parseAsync(buffer, "");
      return [name, gltf];
    }),
  );
  return Object.fromEntries(entries);
}

// Group a node's leaf meshes by material and merge them, so a boat is a
// handful of draw calls instead of thirty. Animated child nodes stay apart.
function compact(node) {
  node.updateMatrix();
  const leaves = node.children.filter((c) => c.isMesh && c.children.length === 0);
  const byMat = new Map();
  for (const mesh of leaves) {
    const key = mesh.material.name || mesh.material.uuid;
    if (!byMat.has(key)) byMat.set(key, []);
    byMat.get(key).push(mesh);
  }
  for (const [, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos = meshes.map((m) => {
      m.updateMatrix();
      let g = m.geometry.clone();
      g.applyMatrix4(m.matrix);
      if (g.index) g = g.toNonIndexed();
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, meshes[0].material);
    mesh.name = meshes[0].name + "_merged";
    for (const m of meshes) node.remove(m);
    node.add(mesh);
  }
  for (const child of node.children) if (!child.isMesh || child.children.length) compact(child);
}

export async function createThreeScene({ canvas, overlay, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 60);
  const motionScale = reducedMotion ? 0.25 : 1;

  scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x1a2234, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.5, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfd6ff, 0.8);
  fill.position.set(-4, 2, 3);
  scene.add(fill);

  const gradient = gradientMap();
  const wallClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BASE + 0.004));
  const matCache = new Map();
  function convert(src, opts = {}) {
    const name = src.name || "unnamed";
    const keyName = name + (opts.clip ? "|clip" : "");
    if (matCache.has(keyName)) return matCache.get(keyName);
    let m;
    if (name.startsWith("Glass")) {
      m = new THREE.MeshStandardMaterial({ color: src.color, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
    } else if (name.startsWith("Glow")) {
      m = new THREE.MeshBasicMaterial({ color: src.color });
    } else {
      m = new THREE.MeshToonMaterial({ color: src.color, gradientMap: gradient });
    }
    if (opts.clip) m.clippingPlanes = [wallClip];
    m.name = name;
    matCache.set(keyName, m);
    return m;
  }

  const outlineMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x060a14) }, uWidth: { value: 0.006 } },
    vertexShader: "uniform float uWidth; void main(){ vec3 p = position + normalize(normal) * uWidth; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: "uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }",
    side: THREE.BackSide,
  });

  function prepare(gltf, { outline = false, clip = false, width = 0.006, merge = true, deep = false } = {}) {
    const root = gltf.scene;
    root.traverse((o) => {
      if (o.isMesh) o.material = convert(o.material, { clip });
    });
    if (deep) {
      const groups = [];
      root.traverse((o) => {
        if (!o.isMesh && o.children.some((c) => c.isMesh)) groups.push(o);
      });
      groups.forEach(compact);
    } else if (merge) compact(root);
    if (outline) {
      const meshes = [];
      root.traverse((o) => {
        if (o.isMesh && !o.material.name.startsWith("Glass") && !o.material.name.startsWith("Glow")) meshes.push(o);
      });
      const mat = width === 0.006 ? outlineMat : outlineMat.clone();
      if (mat !== outlineMat) mat.uniforms.uWidth.value = width;
      for (const m of meshes) {
        const shell = new THREE.Mesh(m.geometry, mat);
        shell.name = "outline";
        m.add(shell);
      }
    }
    return root;
  }

  const gltfs = await parseAll();
  const find = (root, name) => root.getObjectByName(name);

  // --- static set -----------------------------------------------------------
  const table = prepare(gltfs.table);
  scene.add(table);
  const tank = prepare(gltfs.tank);
  tank.traverse((o) => {
    if (o.isMesh && o.material.name.startsWith("Glass")) o.renderOrder = 4;
  });
  scene.add(tank);
  const tray = prepare(gltfs.tray, { outline: true });
  tray.position.set(TRAY.x, 0, TRAY.z);
  scene.add(tray);

  // Each wall is a set of stone chunks over a dark core. Chunks keep their own
  // nodes so cracks can open between them and they can tumble into rubble.
  const walls = [1, 2, 3, 4].map((k) => {
    const wall = prepare(k === 1 ? gltfs.divider : { scene: gltfs.divider.scene.clone(true) }, { clip: true, merge: false });
    wall.position.set(X(k), BASE, 0);
    scene.add(wall);
    const chunks = [];
    let core = null;
    let cap = null;
    wall.traverse((o) => {
      if (o.name.startsWith("Chunk")) chunks.push(o);
      if (o.name === "WallCore") core = o;
      if (o.name === "Cap") cap = o;
    });
    const parts = [...chunks, cap].filter(Boolean).map((o, i) => {
      const seed = k * 31 + i * 7.3;
      const side = hash(seed) < 0.5 ? -1 : 1;
      const spread = 0.05 + hash(seed + 1) * 0.2;
      return {
        o,
        rest: o.position.clone(),
        isCap: o === cap,
        delay: o === cap ? 0 : 0.05 + (1 - o.position.y / HEIGHT) * 0.12 + hash(seed + 2) * 0.28,
        pile: new THREE.Vector3(side * spread, 0.022 + (0.2 - spread) * 0.22 * (0.4 + hash(seed + 3)), o.position.z * 0.85 + (hash(seed + 4) - 0.5) * 0.08),
        spin: new THREE.Vector3((hash(seed + 5) - 0.5) * 2.4, (hash(seed + 6) - 0.5) * 2.0, side * Math.PI / 2 + (hash(seed + 7) - 0.5) * 0.8),
        jitter: (hash(seed + 8) - 0.5) * 2,
      };
    });
    // A near-black core, so the opening gaps read as dark cracks.
    if (core) {
      core.material = core.material.clone();
      core.material.color.set(0x070b14);
    }
    return { wall, parts, core, coreRest: core ? core.position.clone() : null };
  });

  const leak = prepare(gltfs.leak, { deep: true });
  leak.position.set(X(LEAK_AT.x), Y(LEAK_AT.y), FRONT + 0.016);
  scene.add(leak);
  const crackNode = find(leak, "Crack");
  const seal = find(leak, "Seal");

  const neck = prepare(gltfs.neck, { outline: true });
  scene.add(neck);
  const lid = prepare(gltfs.lid, { outline: true });
  scene.add(lid);

  const jug = prepare(gltfs.jug, { outline: true, width: 0.008 });
  scene.add(jug);
  const jugMixer = new THREE.AnimationMixer(jug);
  const pourClip = gltfs.jug.animations.find((a) => a.name === "Pour") || gltfs.jug.animations[0];
  const pourAction = pourClip ? jugMixer.clipAction(pourClip) : null;
  if (pourAction) {
    pourAction.play();
    pourAction.paused = true;
  }
  const jugTilt = (amount) => {
    if (!pourAction) return;
    pourAction.time = amount * pourClip.duration * 0.999;
    jugMixer.update(0);
  };

  const boats = PLACES.map((place) => {
    const boat = prepare(gltfs["boat_" + place.id], { outline: true, width: 0.005 });
    boat.scale.setScalar(BOAT_SCALE);
    scene.add(boat);
    return boat;
  });

  const diverSrc = prepare(gltfs.diver, { outline: true, width: 0.006 });
  const jetSrc = prepare(gltfs.jetpack, { outline: true, width: 0.006 });
  // Crew draw after the water so divers read clearly instead of turning
  // brown behind the teal. Their materials join the transparent pass.
  const crewMats = new Map();
  const crewOutline = outlineMat.clone();
  crewOutline.transparent = true;
  for (const src of [diverSrc, jetSrc]) {
    src.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === "outline") {
        o.material = crewOutline;
      } else if (!o.material.name.startsWith("Glow")) {
        if (!crewMats.has(o.material)) {
          const m = o.material.clone();
          m.transparent = true;
          crewMats.set(o.material, m);
        }
        o.material = crewMats.get(o.material);
      }
      o.renderOrder = 3;
    });
  }
  const crewNodes = [];
  function crewNode(kind, i) {
    if (!crewNodes[i]) {
      const node = (kind === "jet" ? jetSrc : diverSrc).clone(true);
      node.scale.setScalar(kind === "jet" ? JET_SIZE : DIVER_SIZE);
      node.userData = { arm: find(node, "Arm"), fins: find(node, "Fins"), flame: find(node, "Flame"), kind };
      scene.add(node);
      crewNodes[i] = node;
    }
    return crewNodes[i];
  }

  // --- water ----------------------------------------------------------------
  const waterUniforms = () => ({
    uTime: { value: 0 },
    uHeight: { value: 0.1 },
    uAmp: { value: motionScale },
    uSlosh: { value: 0 },
    uLevels: { value: [0, 0, 0, 0, 0] },
    uWidths: { value: [0.025, 0.025, 0.025, 0.025] },
    uBumps: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1)) },
    uRipple: { value: new THREE.Vector3(0, 0, 0) },
    uDeep: { value: new THREE.Color(0x0b3b5c) },
    uShallow: { value: new THREE.Color(0x2fc4cf) },
    uFoam: { value: new THREE.Color(0xeafffb) },
    uOpacity: { value: 0.5 },
  });
  const waterVertex = `
    uniform float uTime, uHeight, uAmp, uSlosh;
    uniform float uLevels[5];
    uniform float uWidths[4];
    uniform vec3 uBumps[4];
    uniform vec3 uRipple;
    varying vec3 vWorld;
    varying float vSurf;
    varying float vTop;
    varying vec3 vNormalW;
    float rip(vec2 p) {
      float d = distance(p, uRipple.xy);
      return uRipple.z * 0.02 * sin(d * 34.0 - uTime * 11.0) * exp(-d * 5.0);
    }
    float wave(vec2 p) {
      return uAmp * (0.010 * sin(p.x * 7.0 + uTime * 1.7) + 0.007 * sin(p.y * 11.0 - uTime * 2.3 + p.x * 3.0)
        + 0.004 * sin((p.x + p.y) * 17.0 + uTime * 3.1) + rip(p))
        + uSlosh * 0.07 * sin(p.x * 2.2 + uTime * 3.4);
    }
    void main() {
      float top = step(0.5, position.y);
      vec4 flat0 = modelMatrix * vec4(position.x, 0.0, position.z, 1.0);
      // One surface for all five cells (same maths as surfaceAt in timeline.js).
      // Each wall is a step; the step hides inside a standing wall and widens
      // into a smooth slope as the wall sinks, so the merge has no seam.
      float u = flat0.x + 2.5;
      float base = uLevels[0];
      for (int k = 0; k < 4; k++) {
        float b = float(k) + 1.0;
        float w = uWidths[k];
        base += (uLevels[k + 1] - uLevels[k]) * smoothstep(b - w, b + w, u);
        vec3 bp = uBumps[k];
        float q = (u - bp.x) / bp.z;
        base += bp.y * exp(-q * q);
      }
      base = max(base, 0.012);
      vSurf = base;
      float h = top * (base + wave(flat0.xz));
      vec4 world = modelMatrix * vec4(position.x, h, position.z, 1.0);
      vWorld = world.xyz;
      vTop = top * step(0.5, normal.y);
      float e = 0.03;
      vec3 n = normalize(vec3(-(wave(flat0.xz + vec2(e, 0.0)) - wave(flat0.xz - vec2(e, 0.0))) / (2.0 * e), 1.0,
                              -(wave(flat0.xz + vec2(0.0, e)) - wave(flat0.xz - vec2(0.0, e))) / (2.0 * e)));
      vNormalW = mix(normalize(mat3(modelMatrix) * normal), n, vTop);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const waterFragment = `
    uniform float uTime, uHeight, uOpacity;
    uniform vec3 uDeep, uShallow, uFoam;
    varying vec3 vWorld;
    varying float vTop;
    varying float vSurf;
    varying vec3 vNormalW;
    void main() {
      float surface = ${BASE.toFixed(3)} + vSurf;
      float d = clamp((surface - vWorld.y) / max(vSurf, 0.001), 0.0, 1.0);
      vec3 col = mix(uShallow, uDeep, pow(d, 0.8));
      float c = sin(vWorld.x * 23.0 + uTime * 1.3) * sin(vWorld.y * 19.0 - uTime * 1.1 + vWorld.z * 7.0);
      col += vec3(0.55, 0.95, 0.95) * 0.12 * smoothstep(0.55, 1.0, c) * (1.0 - d);
      float edge = smoothstep(0.045, 0.0, surface - vWorld.y);
      col = mix(col, uFoam, edge * 0.9 * (1.0 - vTop));
      float alpha = uOpacity + 0.22 * d;
      if (vTop > 0.5) {
        vec3 L = normalize(vec3(0.3, 1.0, 0.6));
        vec3 V = normalize(cameraPosition - vWorld);
        float spec = pow(max(dot(reflect(-L, normalize(vNormalW)), V), 0.0), 18.0);
        float fres = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 2.0);
        col = mix(uShallow * 1.12, uFoam, 0.18 + 0.4 * fres) + spec * 0.55;
        alpha = 0.9;
      }
      gl_FragColor = vec4(col, alpha);
    }`;
  function waterMesh(width) {
    // Slightly thinner than the walls, so a standing wall cleanly hides the step.
    const geo = new THREE.BoxGeometry(width, 1, DEPTH - 0.05, Math.max(8, Math.round(width * 44)), 1, 14);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: waterUniforms(), vertexShader: waterVertex, fragmentShader: waterFragment, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.position.y = BASE;
    scene.add(mesh);
    return mesh;
  }
  const water = waterMesh(CELL * 5 - 0.03);
  water.position.x = 0;

  const trayWater = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1, 0.38), new THREE.MeshToonMaterial({ color: 0x35c3cf, gradientMap: gradient, transparent: true, opacity: 0.9 }));
  trayWater.geometry.translate(0, 0.5, 0);
  trayWater.position.set(TRAY.x, 0.02, TRAY.z);
  scene.add(trayWater);

  // --- streams, splashes, ripples, bubbles -----------------------------------
  const streamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uTime, uAlpha; varying vec2 vUv; void main(){ float b = 0.5 + 0.5 * sin(vUv.x * 46.0 - uTime * 16.0); vec3 c = mix(vec3(0.30, 0.82, 0.86), vec3(0.88, 1.0, 1.0), b * 0.7 + 0.15 * sin(vUv.y * 6.283)); gl_FragColor = vec4(c, uAlpha * (0.78 + 0.22 * b)); }",
    transparent: true,
    depthWrite: false,
  });
  const tubes = [];
  function tube(i, points, radius) {
    if (!tubes[i]) {
      tubes[i] = new THREE.Mesh(new THREE.BufferGeometry(), streamMat);
      tubes[i].renderOrder = 5;
      scene.add(tubes[i]);
    }
    const mesh = tubes[i];
    if (!points || radius < 0.002) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.geometry.dispose();
    mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, radius, 8, false);
  }

  const dropGeo = new THREE.SphereGeometry(1, 8, 6);
  const dropMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradient });
  const DROPS = 200;
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, DROPS);
  drops.frustumCulled = false;
  for (let i = 0; i < DROPS; i++) drops.setColorAt(i, new THREE.Color(0xc8fbf6));
  scene.add(drops);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xe8ffff, transparent: true, opacity: 0.55, depthWrite: false });
  const BUBBLES = 50;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bubbleMat, BUBBLES);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 3;
  scene.add(bubbles);
  const ripples = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xeafffb, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 6;
    scene.add(m);
    return m;
  });
  const talkRings = PLACES.map(() =>
    [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xf2f6ff, transparent: true, depthWrite: false }));
      m.renderOrder = 6;
      scene.add(m);
      return m;
    }),
  );
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0xf5f8ff, transparent: true, depthWrite: false });
  const ropes = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), ropeMat);
    m.renderOrder = 6;
    scene.add(m);
    return m;
  });

  const tmp = new THREE.Object3D();
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const tint = new THREE.Color();
  function setDrops(emitters, t) {
    let n = 0;
    for (const e of emitters) {
      tint.set(e.color !== undefined ? e.color : 0xc8fbf6);
      const count = Math.round(e.count * (reducedMotion ? 0.4 : 1));
      for (let k = 0; k < count && n < DROPS; k++, n++) {
        const seed = e.seed + k * 1.618;
        const phase = fract(t * e.rate + hash(seed));
        const ang = hash(seed + 3.1) * Math.PI * 2;
        const sideways = e.spread * (0.4 + hash(seed + 7.7) * 0.6);
        const up = e.up * (0.5 + hash(seed + 1.3) * 0.5);
        const dirX = e.dirX !== undefined ? e.dirX * (0.6 + 0.4 * hash(seed + 9)) + Math.cos(ang) * 0.25 : Math.cos(ang);
        tmp.position.set(
          e.pos.x + dirX * sideways * phase,
          e.pos.y + up * phase - e.gravity * phase * phase,
          e.pos.z + Math.sin(ang) * sideways * phase * 0.6,
        );
        const s = e.size * (1 - phase * 0.6) * e.strength;
        tmp.scale.setScalar(Math.max(0.0001, s));
        tmp.updateMatrix();
        drops.setMatrixAt(n, tmp.matrix);
        drops.setColorAt(n, tint);
      }
    }
    for (; n < DROPS; n++) {
      tmp.position.set(0, -10, 0);
      tmp.scale.setScalar(0.0001);
      tmp.updateMatrix();
      drops.setMatrixAt(n, tmp.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
  }

  // --- labels ---------------------------------------------------------------
  overlay.innerHTML = "";
  const label = (cls, html) => {
    const el = document.createElement("div");
    el.className = "tag " + cls;
    el.innerHTML = html;
    el.setAttribute("aria-hidden", "true");
    overlay.appendChild(el);
    return el;
  };
  const placeTags = PLACES.map((p) => label("place", `${ICONS[PLACE_ICON[p.id]]}<span>${p.label}</span>`));
  const blockerTags = {
    leak: label("blocker", `${ICONS.leak}<span class="name">Leak</span>`),
    neck: label("blocker", `${ICONS.neck}<span class="name">Narrow neck</span>`),
    lid: label("blocker", `${ICONS.lid}<span class="name">Cover</span>`),
  };
  const clearedText = { leak: "Repaired", neck: "Lifted away", lid: "Lifted away" };
  const trayTag = label("tray", `${ICONS.tray}<span>Lost through the leak</span>`);
  const agreeTag = label("agree", `${ICONS.check}<span>Agreed: clear the blockers first</span>`);
  const project = new THREE.Vector3();
  let width = 1;
  let height = 1;
  function place(el, pos, show) {
    if (!show) {
      el.style.opacity = "0";
      el.style.visibility = "hidden";
      return;
    }
    project.copy(pos).project(camera);
    const x = ((project.x + 1) / 2) * width;
    const y = ((1 - project.y) / 2) * height;
    el.style.visibility = "visible";
    el.style.opacity = String(Math.min(1, show));
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }
  function setBlockerTag(id, state) {
    const status = blockerStatus(state, id);
    const el = blockerTags[id];
    const cleared = status === "cleared" || (id === "leak" && state.leak.patched > 0.6);
    const text = cleared ? clearedText[id] : BLOCKERS[id].name;
    const nameEl = el.querySelector(".name");
    if (nameEl.textContent !== text) {
      nameEl.textContent = text;
      el.querySelector("svg").outerHTML = cleared ? ICONS.check : ICONS[id];
    }
    el.classList.toggle("cleared", cleared);
    return status;
  }

  // --- camera fit -----------------------------------------------------------
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const narrow = width < 640;
    const halfW = narrow ? 2.64 : 2.95;
    const top = narrow ? 2.32 : 2.4;
    const bottom = narrow ? -0.2 : -0.3;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distH = (top - bottom) / 2 / tanHalf;
    const distW = halfW / (tanHalf * camera.aspect);
    const dist = Math.max(distH, distW) + 1.0;
    const midY = (top + bottom) / 2;
    const elev = THREE.MathUtils.degToRad(narrow ? 9 : 11);
    camera.position.set(0, midY + Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(0, midY, 0);
    camera.updateProjectionMatrix();
  }

  // --- per-frame ------------------------------------------------------------
  function render(state) {
    const t = state.ms / 1000;
    const levels = state.levels;
    const amp = motionScale;

    // Water
    // Height of the shared surface at a cell coordinate (same as the shader).
    const profile = (x) => Y(profileAt(x, levels, state.water.widths, (state.water.bumps || []).map((b) => ({ ...b, a: b.a * amp }))));
    const surfaceAt = (i) => profile(i + 0.5);
    const wu = water.material.uniforms;
    wu.uTime.value = t;
    for (let i = 0; i < 5; i++) wu.uLevels.value[i] = levels[i] * HEIGHT;
    for (let k = 0; k < 4; k++) wu.uWidths.value[k] = state.water.widths[k];
    const bumps = state.water.bumps || [];
    for (let k = 0; k < 4; k++) {
      const bp = bumps[k];
      wu.uBumps.value[k].set(bp ? bp.x : 0, bp ? bp.a * HEIGHT * amp : 0, bp ? bp.w : 1);
    }
    wu.uSlosh.value = state.slosh * amp * 0.8;
    wu.uRipple.value.set(0, 0, 0);
    trayWater.scale.y = Math.max(0.001, state.tray * 0.065);
    trayWater.visible = state.tray > 0.01;

    // Walls: cracks open between the chunks as the divers chip, then the
    // chunks tumble down and settle as low rubble on the tank floor.
    const crack = state.walls.crack || 0;
    const crumble = state.walls.crumble || 0;
    const wallFx = [];
    walls.forEach(({ parts, core, coreRest }, w) => {
      for (const p of parts) {
        const o = p.o;
        const local = clamp01((crumble - p.delay) / 0.5);
        const fall = local * local;
        if (local <= 0) {
          // Cracking: the gaps nearest the divers (low middle of the wall) open first.
          const dist = Math.abs(p.rest.y - 0.32) / HEIGHT;
          const open = p.isCap ? 0 : smooth(crack * 1.7 - dist * 1.1);
          o.position.set(p.rest.x + p.jitter * 0.004 * open, p.rest.y - 0.004 * open, p.rest.z + p.jitter * 0.006 * open);
          o.rotation.set(0, 0, p.jitter * 0.05 * open);
          o.scale.set(1, 1 - 0.2 * open, 1 - 0.16 * open);
        } else {
          const arc = Math.sin(Math.PI * local) * 0.05;
          o.position.set(
            p.rest.x + (p.pile.x - p.rest.x) * smooth(local),
            p.rest.y + (p.pile.y - p.rest.y) * fall + arc,
            p.rest.z + (p.pile.z - p.rest.z) * smooth(local),
          );
          o.rotation.set(p.spin.x * fall, p.spin.y * fall, (p.isCap ? 0.15 : p.spin.z) * fall + p.jitter * 0.05 * (1 - fall));
          const shrink = 1 - 0.42 * smooth(local);
          o.scale.set(p.isCap ? 0.9 : 1, (p.isCap ? 1 : 0.87) * shrink, (p.isCap ? 0.55 : 0.9) * shrink);
        }
      }
      if (core) {
        const left = 1 - smooth(crumble * 1.6);
        core.visible = left > 0.02;
        core.scale.y = Math.max(0.001, left);
        core.position.y = coreRest.y * left;
      }
      if (crumble > 0.02 && crumble < 0.95) wallFx.push(X(w + 1));
    });

    // Boats bob on their own surface and lean into the slosh.
    boats.forEach((b, i) => {
      const bob = Math.sin(t * 1.7 + i * 1.3) * 0.012 * amp;
      b.position.set(X(i + 0.5), surfaceAt(i) - 0.005 + bob, 0.02);
      const e = 0.12;
      const tiltWave = Math.atan2(profile(i + 0.5 + e) - profile(i + 0.5 - e), 2 * e) * 0.6;
      b.rotation.z = (Math.sin(t * 1.25 + i * 2.1) * 0.05 + state.slosh * 0.12 * Math.sin(t * 3.4 + i)) * amp + tiltWave;
      b.rotation.x = Math.sin(t * 0.9 + i) * 0.03 * amp;
    });

    // Blockers
    // The crack closes up while the round seal is pressed on over it.
    const patchK = state.leak.patched;
    seal.visible = patchK > 0.01;
    seal.scale.setScalar(Math.max(0.001, smooth(patchK * 1.4)));
    crackNode.scale.setScalar(Math.max(0.001, 1 - 0.85 * smooth(patchK)));
    const leakScale = 1 - smooth(state.leak.gone);
    leak.visible = leakScale > 0.01;
    leak.scale.setScalar(Math.max(0.001, leakScale));
    const lifted = (node, cell, b, baseY) => {
      const off = smooth(b.away);
      node.visible = off < 0.999;
      node.position.set(X(cell + 0.5) + off * (cell < 2.5 ? -3.2 : 3.2), baseY + b.lift * 0.62 + off * 1.9, 0);
      node.rotation.z = Math.sin(t * 2.2 + cell) * 0.03 * b.lift * amp + off * (cell < 2.5 ? 0.4 : -0.4);
    };
    lifted(neck, 1, state.neck, RIM + 0.012);
    lifted(lid, 3, state.lid, RIM + 0.015);

    // Jug
    const jx = X(state.jug.x);
    const jy = Y(state.jug.y);
    jug.visible = state.jug.visible;
    jug.position.set(jx, jy, 0.02);
    jugTilt(state.jug.tilt);
    jug.updateMatrixWorld(true);

    // Stream and what it hits
    const on = state.stream.on;
    const cell = state.stream.cell;
    const cx = X(cell + 0.5);
    const spout = v3(jx + 0.015, jy - 0.01, 0.02);
    const emitters = [];
    const rippleAt = [];
    let tubeIdx = 0;
    if (on > 0.02) {
      const hits = state.stream.hits;
      let landY = surfaceAt(cell);
      if (hits === "neck") landY = neck.position.y + 0.36;
      if (hits === "lid") landY = lid.position.y + 0.08;
      const end = v3(cx + 0.02, landY, 0.02);
      tube(tubeIdx++, [spout, v3(spout.x + 0.04, spout.y - 0.08, 0.02), v3(cx + 0.03, (spout.y + landY) / 2, 0.02), end], 0.032 * Math.sqrt(on));
      if (hits === "water") {
        emitters.push({ pos: end, strength: on, count: 18, rate: 1.6, seed: 1, spread: 0.18, up: 0.22, gravity: 0.3, size: 0.016 });
        rippleAt.push({ x: end.x, y: surfaceAt(cell) + 0.004, z: 0.02, k: on });
        wu.uRipple.value.set(end.x, 0.02, on * amp);
      } else if (hits === "neck") {
        // Most of it pools in the funnel and splashes; a trickle gets through.
        emitters.push({ pos: end, strength: on, count: 18, rate: 1.4, seed: 5, spread: 0.3, up: 0.16, gravity: 0.5, size: 0.022, color: 0x1f8fa6 });
        const below = v3(cx, RIM - 0.01, 0.02);
        tube(tubeIdx++, [below, v3(cx + 0.002, (below.y + surfaceAt(cell)) / 2, 0.02), v3(cx, surfaceAt(cell), 0.02)], 0.011 * on);
        emitters.push({ pos: v3(cx, RIM - 0.01, 0.02), strength: on, count: 6, rate: 1.3, seed: 33, spread: 0.05, up: 0.0, gravity: 0.25, size: 0.011 });
        rippleAt.push({ x: cx, y: surfaceAt(cell) + 0.004, z: 0.02, k: on * 0.45 });
        wu.uRipple.value.set(cx, 0.02, on * 0.4 * amp);
      } else if (hits === "lid") {
        // It bounces off the cover and runs down the outside of the glass.
        emitters.push({ pos: end, strength: on, count: 30, rate: 1.9, seed: 9, spread: 0.7, up: 0.4, gravity: 1.0, size: 0.028, color: 0x1f8fa6 });
        for (const side of [-1, 1]) {
          const ex = cx + side * 0.5;
          tube(tubeIdx++, [v3(ex, RIM + 0.02, FRONT + 0.05), v3(ex + side * 0.02, RIM - 0.4, FRONT + 0.06), v3(ex + side * 0.02, 0.01, FRONT + 0.08)], 0.009 * on);
        }
      }
      if (state.leak.flow > 0.05 && cell !== 0) {
        // leak keeps running even after the jug moves on; handled below
      }
    }
    // The leak drains into the tray until it is patched.
    const flow = state.leak.flow;
    if (flow > 0.02) {
      // Water sprays out of the crack and arcs down into the tray.
      const hole = v3(leak.position.x, leak.position.y, FRONT + 0.03);
      const land = v3(TRAY.x + 0.02, 0.03 + state.tray * 0.065, TRAY.z - 0.06);
      tube(tubeIdx++, [hole, v3(hole.x + 0.03, hole.y + 0.01, hole.z + 0.14), v3(land.x, (hole.y + land.y) * 0.5, land.z - 0.03), land], 0.014 * flow);
      emitters.push({ pos: v3(hole.x, hole.y, hole.z + 0.02), strength: flow, count: 14, rate: 2.2, seed: 41, spread: 0.12, up: 0.06, gravity: 0.16, size: 0.011 });
      emitters.push({ pos: land, strength: flow, count: 10, rate: 1.7, seed: 21, spread: 0.1, up: 0.1, gravity: 0.2, size: 0.01 });
    }
    // Teams and Services spill over the rim when more is poured on top.
    if (state.mode === "more" && on > 0.02 && state.stream.hits === "water" && levels[cell] >= 0.955) {
      for (const side of [-1, 1]) {
        const ex = cx + side * 0.3;
        tube(tubeIdx++, [v3(ex, RIM + 0.01, FRONT - 0.02), v3(ex, RIM - 0.02, FRONT + 0.05), v3(ex, RIM * 0.5, FRONT + 0.07), v3(ex, 0.01, FRONT + 0.09)], 0.01 * on);
      }
    }
    // Chips fly off where each wall diver's hammer lands.
    state.crew.forEach((c, i) => {
      if (c.kind !== "wall" || !c.working) return;
      const hit = Math.abs(Math.sin(t * 7 + i));
      const wx = Math.round(c.x);
      emitters.push({ pos: v3(X(wx) - c.face * 0.035, Y(c.y) + 0.03, -0.14 + (i % 4) * 0.1 + 0.05), strength: 0.5 + 0.5 * hit, count: 5, rate: 1.9, seed: 60 + i * 9, spread: 0.12, up: 0.1, gravity: 0.22, size: 0.012, color: 0x9aa7bd, dirX: -c.face });
    });
    // Dust and grit as a wall crumbles.
    wallFx.forEach((x, k) => {
      emitters.push({ pos: v3(x, BASE + 0.35, 0.05), strength: 1, count: 12, rate: 1.1, seed: 90 + k * 13, spread: 0.3, up: 0.25, gravity: 0.6, size: 0.014, color: 0xb9c3d3 });
    });
    // Splashes where the rushing waters meet.
    (state.water.bumps || []).forEach((bp, k) => {
      if (bp.a * amp < 0.02) return;
      const y = profile(bp.x);
      emitters.push({ pos: v3(X(bp.x), y, 0.1), strength: Math.min(1, bp.a / 0.06), count: 9, rate: 1.5, seed: 120 + k * 11, spread: 0.2, up: 0.22, gravity: 0.5, size: 0.016 });
    });
    for (let i = tubeIdx; i < tubes.length; i++) tube(i, null, 0);
    streamMat.uniforms.uTime.value = t;
    setDrops(emitters, t);

    ripples.forEach((r, k) => {
      const src = rippleAt[0];
      if (!src) {
        r.visible = false;
        return;
      }
      const phase = fract(t * 0.9 + k / 3);
      r.visible = true;
      r.position.set(src.x, src.y, src.z);
      r.scale.setScalar(0.04 + phase * 0.3);
      r.material.opacity = (1 - phase) * 0.8 * src.k;
    });

    // Bubbles rise in each container (and from where the stream lands).
    let b = 0;
    for (let i = 0; i < 5; i++) {
      const top = surfaceAt(i) - 0.03;
      for (let k = 0; k < 10; k++, b++) {
        const seed = i * 17 + k * 3.7;
        const rise = fract(t * (0.12 + hash(seed) * 0.1) + hash(seed + 2));
        const y = BASE + 0.03 + rise * (top - BASE - 0.03);
        const show = top - BASE > 0.08 && !(k > 5 && !(on > 0.02 && cell === i));
        tmp.position.set(X(i + 0.5) + (hash(seed + 5) - 0.5) * 0.7 + Math.sin(t * 2 + seed) * 0.015 * amp, y, (hash(seed + 8) - 0.5) * 0.55);
        tmp.scale.setScalar(show ? 0.008 + hash(seed + 4) * 0.012 : 0.0001);
        tmp.updateMatrix();
        bubbles.setMatrixAt(b, tmp.matrix);
      }
    }
    bubbles.instanceMatrix.needsUpdate = true;

    // Crew
    state.crew.forEach((c, i) => {
      const node = crewNode(c.kind, i);
      const show = c.show;
      node.visible = show > 0.01;
      if (!node.visible) return;
      const s = (c.kind === "jet" ? JET_SIZE : DIVER_SIZE) * (0.4 + 0.6 * smooth(show));
      node.scale.setScalar(s);
      let y = Y(c.y);
      // The leak diver works in front, against the inside of the front glass.
      let z = c.kind === "jet" ? 0.05 : c.kind === "leak" ? -0.14 + (FRONT - 0.1 + 0.14) * smooth(c.go || 0) : -0.14 + (i % 4) * 0.1;
      if (c.kind === "jet") y += 0.31 * smooth(clamp01((c.y - 1) * 4)) - 0.015;
      node.position.set(X(c.x), y + Math.sin(t * 3 + i) * 0.01 * amp, z);
      // Divers turn about 30 degrees toward the camera, so the mask, tank and
      // fins read as a person instead of a flat side-on tube. Jetpack people face front.
      node.rotation.y = c.kind === "jet" ? (c.face > 0 ? 0 : Math.PI) : c.face > 0 ? -0.55 : Math.PI + 0.55;
      const ud = node.userData;
      if (ud.fins) ud.fins.rotation.z = Math.sin(t * 11 + i) * 0.35 * amp;
      if (ud.arm) ud.arm.rotation.z = c.working ? -Math.abs(Math.sin(t * 7 + i)) * 0.9 * amp : 0.15;
      if (ud.flame) ud.flame.scale.set(1, 0.75 + 0.35 * Math.abs(Math.sin(t * 23 + i)) * (reducedMotion ? 0.3 : 1), 1);
      if (c.kind !== "jet") node.rotation.z = Math.sin(t * 2.4 + i) * 0.06 * amp - (c.working ? 0.12 : 0);
    });

    // Talking rings and the agreement rope between the masts.
    const ringOn = state.rings;
    talkRings.forEach((pair, i) => {
      pair.forEach((r, k) => {
        r.visible = ringOn > 0.01;
        if (!r.visible) return;
        const phase = fract(t * 0.55 + k * 0.5);
        r.position.set(X(i + 0.5), boats[i].position.y + 0.55, 0.1);
        r.scale.setScalar(0.05 + phase * 0.32);
        r.material.opacity = ringOn * (1 - phase) * 0.9;
      });
    });
    ropeMat.opacity = state.agree;
    ropes.forEach((r, i) => {
      r.visible = state.agree > 0.01;
      if (!r.visible) return;
      const a = v3(X(i + 0.5), boats[i].position.y + 0.56, 0.02);
      const bb = v3(X(i + 1.5), boats[i + 1].position.y + 0.56, 0.02);
      r.position.copy(a).add(bb).multiplyScalar(0.5);
      r.scale.set(1, a.distanceTo(bb), 1);
      r.quaternion.setFromUnitVectors(v3(0, 1, 0), bb.clone().sub(a).normalize());
    });

    // Labels
    placeTags.forEach((el, i) => place(el, v3(X(i + 0.5), -0.07, 1.02), 1));
    const leakStatus = setBlockerTag("leak", state);
    // Right of the crack: the repairing diver works from the left.
    place(blockerTags.leak, v3(X(LEAK_AT.x) + 0.5, Y(LEAK_AT.y) - 0.02, FRONT + 0.05), leakStatus === "cleared" && (state.crewPhase === "home" || state.leak.gone > 0.2) ? 0 : 1);
    // Labels sit on the front edge of each blocker's plate, so the jug and the
    // jetpack crew never cover them.
    const neckStatus = setBlockerTag("neck", state);
    place(blockerTags.neck, v3(neck.position.x, neck.position.y + 0.02, 0.5), neckStatus === "cleared" ? 0 : 1 - clamp01(state.neck.away * 3));
    const lidStatus = setBlockerTag("lid", state);
    place(blockerTags.lid, v3(lid.position.x, lid.position.y + 0.04, 0.5), lidStatus === "cleared" ? 0 : 1 - clamp01(state.lid.away * 3));
    place(trayTag, v3(TRAY.x - 0.72, 0.03, TRAY.z), state.tray > 0.05 && !(state.mode === "clear" && state.scene.share > 0.05) ? 1 : 0);
    place(agreeTag, v3(0, RIM + 0.86, 0), state.agree);

    renderer.render(scene, camera);
  }

  resize();
  return {
    kind: "webgl",
    render,
    resize,
    dispose() {
      renderer.dispose();
    },
  };
}
