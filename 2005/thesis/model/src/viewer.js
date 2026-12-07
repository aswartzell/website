// Source for ../viewer.js. Rebuild with:
//   npm install three@0.187.0 esbuild
//   npx esbuild src/viewer.js --bundle --minify --format=esm --outfile=viewer.js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// formZ layers, grouped and styled. Anything not listed is shown in white.
const LAYERS = [
  { group: 'Convent', items: [
    ['shell', 'Shell'], ['sanctuary', 'Sanctuary'], ['cells', 'Cells'], ['under_cells', 'Under cells'],
    ['library', 'Library'], ['circulation', 'Circulation'], ['monster', 'Screen'], ['ends', 'Screen ends'],
    ['TUBE', 'Tube'], ['vent', 'Vents'], ['glass', 'Glass'], ['mullions', 'Mullions'], ['railings', 'Railings'],
  ]},
  { group: 'Site', items: [
    ['detailed_context', 'Neighbouring buildings'], ['BUILDINGS', 'City blocks'], ['MASSES', 'Massing'],
    ['GROUND', 'Ground'], ['UNDERGROUND', 'Underground'],
  ]},
];
const HIDDEN = new Set(['sanborn', 'site_bounds', 'ground', 'Layer 1',
  'TUBE', 'railings', 'BUILDINGS', 'MASSES', 'GROUND', 'UNDERGROUND']);
const LAYER_NAMES = new Set([...LAYERS.flatMap((g) => g.items.map((i) => i[0])), ...HIDDEN]);

const mat = {
  white: new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.9, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  red: new THREE.MeshStandardMaterial({ color: 0xb0242e, roughness: 0.8, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x4a4844, roughness: 0.6, flatShading: true, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfd4dc, roughness: 0.1, transparent: true, opacity: 0.3,
    flatShading: true, side: THREE.DoubleSide, depthWrite: false }),
  context: new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 1, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  ground: new THREE.MeshStandardMaterial({ color: 0xdedbd5, roughness: 1, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
};
const MATERIAL_FOR = {
  shell: 'red', sanctuary: 'red', glass: 'glass', mullions: 'dark', railings: 'dark', vent: 'dark',
  BUILDINGS: 'context', MASSES: 'context', 'detailed_context': 'context',
  GROUND: 'ground', UNDERGROUND: 'ground',
};
const EDGES = new Set(['shell', 'sanctuary', 'cells', 'under_cells', 'library', 'circulation', 'monster', 'ends',
  'TUBE', 'detailed_context', 'BUILDINGS', 'MASSES']);
const edgeMat = new THREE.LineBasicMaterial({ color: 0x1d1d1d, transparent: true, opacity: 0.35 });
const edgeMatLight = new THREE.LineBasicMaterial({ color: 0x1d1d1d, transparent: true, opacity: 0.12 });

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4cc, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-40, 80, 60);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 5000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 5;
controls.maxDistance = 1500;

const HOME = { pos: new THREE.Vector3(-70, 75, -45), target: new THREE.Vector3(4, 8, 4) };
function home() {
  // Pull back on narrow (portrait) screens so the whole convent fits.
  const k = Math.max(1, 1.3 / Math.max(camera.aspect, 0.4));
  camera.position.copy(HOME.pos).sub(HOME.target).multiplyScalar(k).add(HOME.target);
  controls.target.copy(HOME.target);
  controls.update();
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
home();
new ResizeObserver(resize).observe(stage);

const layerObjects = new Map();
const status = document.getElementById('status');

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.load('model.glb', (gltf) => {
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const name = o.parent && o.parent !== gltf.scene && !o.parent.isScene && LAYER_NAMES.has(o.parent.name) ? o.parent.name : o.name;
    o.material = mat[MATERIAL_FOR[name] || 'white'];
    const group = new THREE.Group();
    group.name = name;
    o.parent.add(group);
    group.add(o);
    if (EDGES.has(name)) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25),
        MATERIAL_FOR[name] === 'context' ? edgeMatLight : edgeMat);
      e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale);
      group.add(e);
    }
    layerObjects.set(name, group);
    if (HIDDEN.has(name)) group.visible = false;
  }
  console.log('layers', [...layerObjects.keys()].join('|'));
  scene.add(gltf.scene);
  buildPanel();
  status.hidden = true;
}, (e) => {
  if (e.total) status.textContent = `Loading model… ${Math.round(e.loaded / e.total * 100)}%`;
}, () => { status.textContent = 'The model could not be loaded.'; });

function buildPanel() {
  const list = document.getElementById('layers');
  for (const { group, items } of LAYERS) {
    const h = document.createElement('p');
    h.className = 'group';
    h.textContent = group;
    list.appendChild(h);
    for (const [key, label] of items) {
      const obj = layerObjects.get(key);
      if (!obj) continue;
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = obj.visible;
      box.addEventListener('change', () => { obj.visible = box.checked; });
      const sw = document.createElement('span');
      sw.className = 'swatch ' + (MATERIAL_FOR[key] || 'white');
      row.append(box, sw, document.createTextNode(label));
      list.appendChild(row);
    }
  }
}

document.getElementById('home').addEventListener('click', home);
document.getElementById('top').addEventListener('click', () => {
  camera.position.set(HOME.target.x, 160, HOME.target.z + 0.01);
  controls.target.copy(HOME.target);
  controls.update();
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
window.__viewer = { camera, controls, scene, layerObjects };
