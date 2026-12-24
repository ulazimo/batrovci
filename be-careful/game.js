import * as THREE from './lib/three.module.min.js';
import { SAVE_KEY, readSave, writeSave, WORLD, WORLD_COUNT, TRAIN_MULT, GIFT_SPEED_MULT, THEME, QUEST, OP_SPEED, GYM, GIFT, DISASTERS, STAGES, BOATS, CONFIG, moveSpeed, treadmillCost, clawCost, aquariumCost, AQUARIUM } from './data.js';
import { openFishing } from './fishing.js';

const L = THEME.stageLength || CONFIG.stageLength, W = CONFIG.stageWidth, HALF = W / 2;
const BASE_BACK = 48;              // base area is z in (0, BASE_BACK)
const END_Z = -STAGES.length * L;  // far end of the last stage
const $ = id => document.getElementById(id);
const fmt = n => Math.floor(n).toLocaleString('en-US');
const rand = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
const save = Object.assign({ money: 0, speed: 0, tl: 1, started: false, boats: [], aq: [], aqLvl: 0, aqUpEnd: 0, claw: 1, strength: 0, giftAt: 0, best: 0, w2: false, w3: false, world: 1, opAt: 0 }, readSave());
let wiped = false;
const store = () => { if (!wiped) writeSave(save); };
addEventListener('pagehide', store); document.addEventListener('visibilitychange', () => { if (document.hidden) store(); }); // phones can kill the tab any time
$('reset').onclick = () => { if (confirm('Delete your save and start over?')) { wiped = true; localStorage.removeItem(SAVE_KEY); location.reload(); } };

// ---------- renderer / scene ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('start').innerHTML = '<h1>BE CAREFUL</h1><p>This device or browser can\'t show 3D (WebGL). Try updating the browser or using another one.</p>'; throw e; }
const maxRatio = () => Math.min(devicePixelRatio || 1, 2);
let resScale = 1; // 1 = full sharpness; updateQuality() lowers it on slow devices
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const WATER = THEME.water;
scene.background = new THREE.Color(WATER);
scene.fog = new THREE.FogExp2(WATER, 0.013);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xaef0ff, 0x3a4a30, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(10, 40, 10); scene.add(sun);
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  renderer.setPixelRatio(maxRatio() * resScale); renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
new ResizeObserver(resize).observe($('controls')); // iOS sometimes reports the old size in the resize event when you rotate
// everything under the HUD (alerts, trophy) moves down when the pills wrap to more lines
const placeHud = () => document.documentElement.style.setProperty('--hud', Math.ceil($('hud').getBoundingClientRect().bottom) + 'px');
new ResizeObserver(placeHud).observe($('hud')); addEventListener('resize', placeHud); placeHud();

// Slow device? Draw fewer pixels until it runs smoothly. If fewer pixels don't help
// (e.g. an iPhone in Low Power Mode is locked to 30 fps), put the sharpness back and stop trying.
const Q = { n: -20, sum: 0, before: 0, done: false };
function updateQuality(ms) {
  if (Q.done || document.hidden || ms > 1000) return;
  if (++Q.n <= 0) return; // skip loading hiccups
  Q.sum += ms; if (Q.n < 60 && Q.sum < 2500) return; // judge after 60 frames, or 2.5 s on a really slow device
  const avg = Q.sum / Q.n; Q.n = -5; Q.sum = 0;
  if (Q.before && avg > Q.before * 0.92) { resScale = Math.min(1, resScale / 0.8); Q.done = true; resize(); return; }
  Q.before = 0;
  if (avg > 22 && maxRatio() * resScale > 0.7) { Q.before = avg; resScale *= 0.8; resize(); }
}

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// Objects that fade out when they're between the camera and the diver.
const occluders = [];
const occ = (o, hw) => { occluders.push({ o, hw, faded: false }); return o; };
function setFade(o, f) {
  o.traverse(m => {
    if (!m.material) return;
    if (m.userData.op === undefined) { m.userData.op = m.material.opacity; m.userData.tr = m.material.transparent; }
    m.material.transparent = f || m.userData.tr; m.material.opacity = f ? 0.15 : m.userData.op; m.material.needsUpdate = true;
  });
}

// Canvas-texture text label on a flat plane.
function label(lines, { w = 4, h = 1.2, bg = 'rgba(0,0,0,.6)', color = '#fff', font = 'bold 64px system-ui', px = 512 } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d');
  const draw = (ls) => {
    g.clearRect(0, 0, c.width, c.height);
    if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const arr = Array.isArray(ls) ? ls : [ls];
    arr.forEach((l, i) => {
      const t = typeof l === 'string' ? { text: l } : l;
      let f = t.font || font; g.font = f; g.fillStyle = t.color || color;
      // shrink the font until the text fits inside the sign
      const maxW = c.width * 0.9, lineH = c.height / arr.length * 0.9, w = g.measureText(t.text).width;
      const size = parseFloat(f.match(/(\d+(?:\.\d+)?)px/)[1]);
      const fit = Math.min(size, size * maxW / Math.max(1, w), lineH);
      if (fit < size) { f = f.replace(/\d+(?:\.\d+)?px/, fit.toFixed(1) + 'px'); g.font = f; }
      g.fillText(t.text, c.width / 2, c.height * (i + 0.5) / arr.length);
    });
    tex.needsUpdate = true;
  };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, fog: false }));
  draw(lines); m.userData.draw = draw;
  return m;
}

// Fake light (a soft glowing ball). Real lights appearing mid-game make phones freeze while they rebuild every material.
let glowTex;
function glowBall(color, size, y) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sp.scale.set(size, size, 1); sp.position.y = y; return sp;
}

// ---------- world ----------
// Base floor
const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, BASE_BACK + 40), mat(THEME.base));
baseFloor.rotation.x = -Math.PI / 2; baseFloor.position.set(0, 0, (BASE_BACK + 40) / 2); scene.add(baseFloor);
// Start line (checkered)
{
  const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d');
  for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.5), new THREE.MeshBasicMaterial({ map: t }));
  line.rotation.x = -Math.PI / 2; line.position.set(0, 0.02, 0.75); scene.add(line);
}

// Stages
const holes = [];
STAGES.forEach((st, i) => {
  const z0 = -i * L, zc = z0 - L / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), mat(st.floor)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); scene.add(floor);
  // gate arch
  const col = new THREE.Color(st.color);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 19, 1.2), mat(col)); p.position.set(s * (HALF - 1), 9.5, z0); scene.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, 1.2), mat(col)); beam.position.set(0, 19, z0); scene.add(beam);
  const nm = label(st.name.toUpperCase(), { w: 14, h: 2.6, bg: 'rgba(0,0,0,.55)', color: st.color, font: 'bold 120px system-ui', px: 1024 });
  nm.position.set(0, 21.3, z0); scene.add(nm);
  // recommended-speed post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.5), mat(0x6d4c41)); post.position.set(-HALF + 4, 1.75, z0 - 3); scene.add(post);
  const sign = label(['RECOMMENDED', { text: '⚡ ' + fmt(st.rec), color: '#7cf3ff', font: 'bold 90px system-ui' }], { w: 4, h: 2, font: 'bold 52px system-ui' });
  sign.position.set(-HALF + 4, 4, z0 - 3); scene.add(sign);
  // safe holes: jump in to hide from disasters
  const n = i % 2 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const h = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color: 0x050a10 }));
    h.rotation.x = -Math.PI / 2; h.position.set(n === 1 ? rand(-6, 6) : (k ? 1 : -1) * rand(8, 14), 0.03, z0 - L * (n === 1 ? 0.5 : 0.3 + k * 0.4));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 24), new THREE.MeshBasicMaterial({ color: 0x6b5a3a }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(h.position).setY(0.04);
    scene.add(h, ring); holes.push({ pos: h.position, ring });
  }
});
// End wall
const endWall = new THREE.Mesh(new THREE.BoxGeometry(W, 14, 2), mat(0x3b4a55)); endWall.position.set(0, 7, END_Z - 1); scene.add(endWall);

// Rocks + seaweed along the sides
// (instanced: hundreds of them, but only one draw call each for the graphics chip)
const inst = (geo, objs, colors) => {
  const im = new THREE.InstancedMesh(geo, mat(0xffffff), objs.length);
  objs.forEach((o, i) => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, colors[i]); });
  scene.add(im); return im;
};
const rocks = [], rockCols = [];
for (let z = BASE_BACK; z > END_Z; z -= 3) for (const s of [-1, 1]) {
  const r = new THREE.Object3D(); rockCols.push(new THREE.Color().setHSL(THEME.rockHue, THEME.rockSat, rand(THEME.rockLight[0], THEME.rockLight[1])));
  const sc = rand(1.5, 3.5); r.scale.set(sc, sc * rand(0.8, 1.8), sc); r.position.set(s * (HALF + rand(0.5, 2)), sc * 0.6, z + rand(-1, 1)); r.rotation.set(rand(0, 3), rand(0, 3), 0); rocks.push(r);
}
inst(new THREE.DodecahedronGeometry(1, 0), rocks, rockCols);
const weeds = [], weedCols = [];
const weedG = new THREE.ConeGeometry(0.25, 3, 5); weedG.translate(0, 1.5, 0);
for (let i = 0; i < 160; i++) {
  const w = new THREE.Object3D(); weedCols.push(new THREE.Color().setHSL(rand(THEME.weedHue[0], THEME.weedHue[1]), 0.6, rand(0.3, 0.45)));
  const s = Math.random() < 0.5 ? -1 : 1; w.position.set(s * rand(HALF - 4, HALF - 1), 0, rand(END_Z, BASE_BACK)); w.scale.setScalar(rand(0.6, 1.6));
  w.userData.ph = rand(0, 6); weeds.push(w);
}
const weedMesh = inst(weedG, weeds, weedCols); weedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
// Bubbles
const bubbleCount = 400, bubblePos = new Float32Array(bubbleCount * 3);
for (let i = 0; i < bubbleCount; i++) { bubblePos[i * 3] = rand(-HALF, HALF); bubblePos[i * 3 + 1] = rand(0, 25); bubblePos[i * 3 + 2] = rand(END_Z, BASE_BACK); }
const bubbleGeo = new THREE.BufferGeometry(); bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
scene.add(new THREE.Points(bubbleGeo, new THREE.PointsMaterial({ color: 0xcff6ff, size: 0.25, transparent: true, opacity: 0.6 })));

// ---------- base buildings ----------
function stand(x, z, title, color, comingSoon) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 2), mat(0xa1887f)); counter.position.y = 0.7; g.add(counter);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.5, 0.3), mat(0x795548)); p.position.set(s * 2.3, 1.75, -0.8); g.add(p); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 2.6), mat(color)); roof.position.set(0, 3.6, -0.5); g.add(roof);
  const sg = label(comingSoon ? [title, { text: 'coming soon', font: 'bold 44px system-ui', color: '#ccc' }] : title, { w: 5, h: comingSoon ? 1.8 : 1.2, font: 'bold 70px system-ui' });
  sg.position.set(0, 4.8, -0.5); g.add(sg);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: comingSoon ? 0.2 : 0.5 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.03, 2.6); g.add(pad);
  scene.add(g); occ(g, 3.2); return { x, z: z + 2.6, r: 2.4 };
}
const sellStand = stand(12, 14, '💰 SELL BOATS', 0x2e7d32);
const animalStand = stand(14, 40, '🐠 SELL ANIMALS', 0x1565c0);
const clawStand = stand(-14, 40, '🦾 CLAW UPGRADE', 0x6a1b9a);
const clawLabel = label('', { w: 4, h: 1.2, font: 'bold 52px system-ui' }); clawLabel.position.set(-14, 2.4, 43.6); scene.add(clawLabel); occ(clawLabel, 2);
const drawClaw = () => clawLabel.userData.draw([`CLAW LV ${save.claw}`, { text: `upgrade $${fmt(clawCost(save.claw))}`, color: '#ffd54a' }]);
drawClaw();

// Boat fishing dock: the boat floats up to the surface, the claw goes down
const dock = { x: -15, z: 25, r: 2.6 };
{
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 5), mat(0x8d6e63)); deck.position.set(dock.x, 0.2, dock.z); scene.add(deck);
  for (let i = -2; i <= 2; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 0.12), mat(0x5d4037)); pl.position.set(dock.x, 0.42, dock.z + i); scene.add(pl); }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 30), mat(0xeeeeee)); rope.position.set(dock.x - 2.4, 15, dock.z - 2); scene.add(rope);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 1, 2), mat(0xffffff)); hull.position.set(dock.x - 2.4, 26, dock.z - 2); scene.add(hull);
  const sg = label('🎣 BOAT FISHING', { w: 5.5, h: 1.2, font: 'bold 70px system-ui', bg: 'rgba(0,70,110,.85)' }); sg.position.set(dock.x, 4.2, dock.z - 2.6); scene.add(sg); occ(sg, 2.8);
}
const dockLabel = label('', { w: 4.5, h: 1.2, font: 'bold 52px system-ui' }); dockLabel.position.set(dock.x, 2.6, dock.z - 2.6); scene.add(dockLabel); occ(dockLabel, 2.3);
const drawDock = () => dockLabel.userData.draw([`Your boats: ${save.boats.length}`, { text: save.boats.length ? 'tap FISH' : 'bring a boat here!', color: '#7cf3ff' }]);
drawDock();

// Gym: train strength to carry 2 boats
const gym = { x: 15.5, z: 25, w: 5, d: 4 };
const gymParts = {};
{
  const mat2 = new THREE.Mesh(new THREE.BoxGeometry(gym.w, 0.2, gym.d), mat(0xc62828)); mat2.position.set(gym.x, 0.1, gym.z); scene.add(mat2);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 2.4), mat(0x37474f)); bench.position.set(gym.x + 1.6, 0.5, gym.z); scene.add(bench);
  for (const s of [-1, 1]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.15), mat(0x90a4ae)); rack.position.set(gym.x - 2, 1.2, gym.z + s * 1.6); scene.add(rack);
  }
  const sg = label('💪 GYM', { w: 4, h: 1.1, font: 'bold 70px system-ui', bg: 'rgba(140,20,20,.85)' }); sg.position.set(gym.x, 4.4, gym.z - 2.3); scene.add(sg); occ(sg, 2);
  // dumbbell the diver lifts while training
  const db = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6), mat(0xb0bec5)); bar.rotation.z = Math.PI / 2; db.add(bar);
  for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 12), mat(0x212121)); pl.rotation.z = Math.PI / 2; pl.position.x = s * 0.7; db.add(pl); }
  db.visible = false; gymParts.db = db;
}
const gymLabel = label('', { w: 4.6, h: 1.4, font: 'bold 50px system-ui' }); gymLabel.position.set(gym.x, 2.9, gym.z - 2.3); scene.add(gymLabel); occ(gymLabel, 2.3);
function drawGym() {
  gymLabel.userData.draw(save.strength >= 100 ? ['STRENGTH MAX ✅', { text: 'carry 2 boats!', color: '#7cf3ff' }]
    : [`STRENGTH ${Math.floor(save.strength)}%`, { text: 'stand here to train', color: '#ffd54a' }]);
}
drawGym();

// Free gift every 9 hours
const gift = { x: 5, z: 29, r: 2.2 };
const giftBox = new THREE.Group();
{
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), mat(0xe53935)); box.position.y = 0.7; giftBox.add(box);
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.45, 0.3), mat(0xffd54a)); rib1.position.y = 0.7; giftBox.add(rib1);
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.45, 1.65), mat(0xffd54a)); rib2.position.y = 0.7; giftBox.add(rib2);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 6, 12), mat(0xffd54a)); bow.position.y = 1.55; giftBox.add(bow);
  giftBox.position.set(gift.x, 0, gift.z); scene.add(giftBox);
}
const giftLabel = label('', { w: 4.4, h: 1.3, font: 'bold 50px system-ui' }); giftLabel.position.set(gift.x, 3.2, gift.z); scene.add(giftLabel); occ(giftLabel, 2.2);
const giftReady = () => Date.now() >= (save.giftAt || 0);
function drawGift() {
  if (giftReady()) giftLabel.userData.draw(['🎁 FREE GIFT', { text: 'READY! open it', color: '#7CFC00' }]);
  else {
    const l = Math.ceil((save.giftAt - Date.now()) / 1000), h = Math.floor(l / 3600), m = Math.floor(l % 3600 / 60), sec = l % 60;
    giftLabel.userData.draw(['🎁 next gift', { text: `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`, color: '#ffd54a' }]);
  }
}
drawGift();

// Quest board + portal to the other world
const portal = { x: -6, z: 29, r: 2.4 };
const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.3, 10, 32), new THREE.MeshBasicMaterial({ color: THEME.portal }));
portalRing.position.set(portal.x, 2.6, portal.z); scene.add(portalRing);
const portalCore = new THREE.Mesh(new THREE.CircleGeometry(2, 32), new THREE.MeshBasicMaterial({ color: THEME.portal, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
portalCore.position.copy(portalRing.position); scene.add(portalCore);
const questLabel = label('', { w: 6, h: 2, font: 'bold 48px system-ui', bg: 'rgba(60,30,0,.85)' }); questLabel.position.set(portal.x, 6.2, portal.z); scene.add(questLabel); occ(questLabel, 3);
const unlocked = w => w === 1 || !!save['w' + w];
const ALL_WORLDS = Array.from({ length: WORLD_COUNT }, (_, i) => i + 1);
const otherWorlds = () => ALL_WORLDS.filter(w => w !== WORLD && unlocked(w));
const portalOpen = () => otherWorlds().length > 0;
const questOpen = () => QUEST && !unlocked(QUEST.unlock);
function drawQuest() {
  portalCore.visible = portalOpen();
  if (questOpen()) questLabel.userData.draw([portalOpen() ? '📜 QUEST · 🌀 PORTAL' : '📜 QUEST', { text: `bring a 👑 ${QUEST.boat}`, color: '#ffd54a' }, { text: `to unlock WORLD ${QUEST.unlock}`, color: '#ea80fc' }]);
  else questLabel.userData.draw(['🌀 PORTAL', { text: 'travel between worlds', color: '#81d4fa' }, { text: WORLD === WORLD_COUNT ? `World ${WORLD_COUNT + 1} coming soon...` : `Worlds open: ${ALL_WORLDS.filter(unlocked).join(', ')}`, color: '#ccc', font: 'bold 36px system-ui' }]);
}
drawQuest();

// Aquarium
const AQ = { x: 0, y: 2.6, z: 41, w: 10, h: 5, d: 3 };
{
  const tank = new THREE.Mesh(new THREE.BoxGeometry(AQ.w, AQ.h, AQ.d), new THREE.MeshLambertMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.3, depthWrite: false }));
  tank.position.set(AQ.x, AQ.y, AQ.z); scene.add(tank); occ(tank, 5.5);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(AQ.w + 0.3, 0.3, AQ.d + 0.3), mat(0x37474f)); rim.position.set(AQ.x, 0.15, AQ.z); scene.add(rim); occ(rim, 5.5);
  const rim2 = new THREE.Mesh(rim.geometry, mat(0x37474f)); rim2.position.copy(rim.position); rim2.position.y = AQ.h + 0.15; scene.add(rim2); occ(rim2, 5.5);
}
const aqLabel = label('', { w: 8, h: 1.4, font: 'bold 64px system-ui', px: 640 }); aqLabel.position.set(AQ.x, AQ.h + 1.9, AQ.z); scene.add(aqLabel); occ(aqLabel, 3.5);
const aqCap = () => AQUARIUM.base + AQUARIUM.perUpgrade * save.aqLvl;
const aqUp = { x: 0, z: 36.5, r: 1.8 };
const aqUpPad = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0x00bcd4, transparent: true, opacity: 0.6 }));
aqUpPad.rotation.x = -Math.PI / 2; aqUpPad.position.set(aqUp.x, 0.03, aqUp.z); scene.add(aqUpPad);
const aqUpLabel = label('', { w: 4.4, h: 1.4, font: 'bold 50px system-ui' }); aqUpLabel.position.set(aqUp.x, 1.9, aqUp.z - 1.2); scene.add(aqUpLabel); occ(aqUpLabel, 2.2);
function drawAq() {
  aqLabel.userData.draw(`🐟 AQUARIUM ${save.aq.length}/${aqCap()}`);
  const left = Math.ceil((save.aqUpEnd - Date.now()) / 1000);
  aqUpLabel.userData.draw(save.aqUpEnd ? ['UPGRADING...', { text: `⏳ ${Math.max(0, left)}s`, color: '#7cf3ff' }]
    : [`UPGRADE +${AQUARIUM.perUpgrade}`, { text: `$${fmt(aquariumCost(save.aqLvl))}`, color: '#ffd54a' }]);
}
const emojiTexCache = {};
function emojiTex(e) {
  if (emojiTexCache[e]) return emojiTexCache[e];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.font = '100px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (emojiTexCache[e] = t);
}
let aqSprites = [];
function refreshAquarium() {
  for (const sp of aqSprites) scene.remove(sp);
  aqSprites = save.aq.map(c => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(c.emoji) }));
    const sc = 0.9 + c.tier * 0.18; sp.scale.set(sc, sc, 1);
    sp.userData = { sc, y: rand(0.7, AQ.h - 0.7), z: AQ.z + rand(-0.9, 0.9), ph: rand(0, 6), sp: rand(0.25, 0.6) };
    scene.add(sp); return sp;
  });
  drawAq();
}
refreshAquarium();

// Speed trainer (treadmill + funny screen)
const tread = { x: -12, z: 14, w: 4, d: 6 };
{
  const base = new THREE.Mesh(new THREE.BoxGeometry(tread.w, 0.4, tread.d), mat(0x263238)); base.position.set(tread.x, 0.2, tread.z); scene.add(base);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(tread.w - 0.6, 0.45, tread.d - 0.4), mat(0x111111)); belt.position.set(tread.x, 0.21, tread.z); scene.add(belt);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2, 0.2), mat(0x90a4ae)); r.position.set(tread.x + s * 1.8, 1.2, tread.z - 2.6); scene.add(r); }
  const lb = label('⚡ TRAIN SPEED', { w: 5, h: 1, font: 'bold 70px system-ui', bg: 'rgba(0,60,90,.8)' }); lb.position.set(tread.x, 3, tread.z - 2.9); scene.add(lb); occ(lb, 2.5);
}
const tvCanvas = document.createElement('canvas'); tvCanvas.width = 384; tvCanvas.height = 216;
const tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace;
{
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.6, 5, 0.4), mat(0x222222)); frame.position.set(tread.x, 6.5, tread.z - 5); scene.add(frame); occ(frame, 4.3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), new THREE.MeshBasicMaterial({ map: tvTex, fog: false })); scr.position.set(tread.x, 6.5, tread.z - 4.78); scene.add(scr); occ(scr, 4.3);
}
const treadUp = { x: -5, z: 18, r: 1.8 };
const treadUpPad = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: 0.6 }));
treadUpPad.rotation.x = -Math.PI / 2; treadUpPad.position.set(treadUp.x, 0.03, treadUp.z); scene.add(treadUpPad);
const treadUpLabel = label('', { w: 4, h: 1.4, font: 'bold 52px system-ui' }); treadUpLabel.position.set(treadUp.x, 2.6, treadUp.z); scene.add(treadUpLabel); occ(treadUpLabel, 2);
const drawTreadUp = () => treadUpLabel.userData.draw([`TREADMILL LV ${save.tl}`, { text: `upgrade $${fmt(treadmillCost(save.tl))}`, color: '#ffd54a' }]);
drawTreadUp();

// Funny clips on the TV (made-up cartoons).
function drawTV(t) {
  const g = tvCanvas.getContext('2d'), w = tvCanvas.width, h = tvCanvas.height;
  const clip = Math.floor(t / 5) % 4, k = (t % 5) / 5;
  g.fillStyle = ['#87ceeb', '#ffe0b2', '#c8e6c9', '#f8bbd0'][clip]; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const emoji = (e, x, y, s, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); g.font = `${s}px serif`; g.fillText(e, 0, 0); g.restore(); };
  if (clip === 0) { // fish slips on a banana
    emoji('🍌', w * 0.6, h * 0.75, 40);
    const x = w * (0.1 + k * 0.6), slip = k > 0.75;
    emoji('🐟', x, slip ? h * 0.4 - (k - 0.75) * 300 : h * 0.68, 60, slip ? k * 20 : 0);
    if (k > 0.85) { g.font = 'bold 40px system-ui'; g.fillStyle = '#d32f2f'; g.fillText('WHOOPS!', w / 2, 30); }
  } else if (clip === 1) { // crab dance party
    for (let i = 0; i < 4; i++) emoji('🦀', w * (0.2 + i * 0.2), h * 0.6 + Math.sin(t * 10 + i) * 18, 50, Math.sin(t * 8 + i) * 0.4);
    g.font = 'bold 30px system-ui'; g.fillStyle = '#6a1b9a'; g.fillText('🎵 CRAB RAVE 🎵', w / 2, 30);
  } else if (clip === 2) { // octopus tries to juggle
    emoji('🐙', w / 2, h * 0.72, 70);
    for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; emoji('🥚', w / 2 + Math.cos(a) * 70, h * 0.4 + Math.sin(a) * 40, 28); }
    if (k > 0.8) emoji('🍳', w * 0.8, h * 0.8, 40);
  } else { // shark scared of a tiny fish
    const x = w * (0.9 - k * 1.1);
    emoji('🦈', x, h * 0.55, 70); emoji('🐠', x + 110, h * 0.55, 30);
    g.font = 'bold 26px system-ui'; g.fillStyle = '#333'; g.fillText('AAAAH!!', x, h * 0.25);
  }
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h - 22, w, 22); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui';
  g.fillText(['Fish vs Banana', 'Crab Rave', 'Octopus Chef', 'Brave Little Fish'][clip] + ' — FishTube', w / 2, h - 11);
  tvTex.needsUpdate = true;
}

// Legendary board before Common
const legendBoard = label('', { w: 9, h: 2.4, font: 'bold 70px system-ui', bg: 'rgba(60,40,0,.85)' });
legendBoard.position.set(0, 5.5, 4); scene.add(legendBoard); occ(legendBoard, 4.5);
for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.5, 0.3), mat(0x795548)); p.position.set(s * 4, 2.25, 4.1); scene.add(p); }

// ---------- diver ----------
const diver = new THREE.Group();
const suit = mat(0x1e2a38), yellow = mat(0xffc107), skin = mat(0xffcc99);
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.8, 4, 8), suit); torso.position.y = 1.55; diver.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), skin); head.position.y = 2.45; diver.add(head);
const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), suit); hood.position.y = 2.5; diver.add(hood);
const mask = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.2), new THREE.MeshLambertMaterial({ color: 0x4dd0e1, emissive: 0x0b4f5a })); mask.position.set(0, 2.5, 0.32); diver.add(mask);
const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 10), yellow); tank.position.set(0, 1.7, -0.5); diver.add(tank);
const legs = [], arms = [];
for (const s of [-1, 1]) {
  const leg = new THREE.Group(); leg.position.set(s * 0.22, 1.0, 0);
  const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.9), suit); lm.position.y = -0.45; leg.add(lm);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.8), yellow); fin.position.set(0, -0.92, 0.25); leg.add(fin);
  diver.add(leg); legs.push(leg);
  const arm = new THREE.Group(); arm.position.set(s * 0.6, 2.0, 0);
  const am = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8), suit); am.position.y = -0.4; arm.add(am);
  diver.add(arm); arms.push(arm);
}
scene.add(diver); diver.add(gymParts.db);
const player = { pos: new THREE.Vector3(0, 0, 22), vy: 0, onGround: true, flying: null, facing: Math.PI, chased: false, inHole: null };
const HOLE_Y = -1.7;
player.carry = []; player.carriedMeshes = [];
Object.defineProperty(player, 'carrying', { get() { return this.carry.length ? this.carry[this.carry.length - 1] : null; } });
const capacity = () => save.strength >= 100 ? 2 : 1;
const carryNames = () => player.carry.map(b => b.name).join(' + ');
const carryValue = () => player.carry.reduce((a, b) => a + b.price, 0);

// ---------- boxes ----------
const RARITY_STAGE = i => STAGES[i];
function pickBoat(stageIdx) {
  const list = BOATS[stageIdx]; let r = Math.random() * list.reduce((a, b) => a + b[2], 0);
  for (const b of list) { r -= b[2]; if (r <= 0) return { name: b[0], price: b[1], stage: stageIdx, world: WORLD }; }
  return { name: list[0][0], price: list[0][1], stage: stageIdx, world: WORLD };
}
function makeBox(boat) {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), mat(0xc19a6b)); cube.position.y = 0.65; g.add(cube);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 1.62), mat(0xa47e50)); tape.position.y = 1.2; g.add(tape);
  const st = RARITY_STAGE(boat.stage);
  for (const r of [0, Math.PI]) {
    const lb = label([{ text: boat.name, color: '#3e2723' }, { text: st.name.toUpperCase(), color: st.color, font: 'bold 50px system-ui' }],
      { w: 1.5, h: 0.8, bg: 'rgba(255,248,230,.95)', font: 'bold 46px system-ui', px: 360 });
    lb.position.set(0, 0.65, 0.81); const pivot = new THREE.Group(); pivot.rotation.y = r; pivot.add(lb); g.add(pivot);
  }
  if (boat.stage === STAGES.length - 1) { // legendary glow
    g.add(glowBall(0xffd54a, 6, 1));
  }
  return g;
}
const slots = [];
STAGES.forEach((st, i) => {
  for (let k = 0; k < CONFIG.boxesPerStage; k++) {
    const pos = new THREE.Vector3(rand(-HALF + 6, HALF - 6), 0, -i * L - L * (0.25 + 0.6 * (k + Math.random() * 0.6) / CONFIG.boxesPerStage));
    slots.push({ stage: i, pos, box: null, boat: null, timer: i === STAGES.length - 1 ? Infinity : 0 });
  }
});
function fillSlot(s) {
  s.boat = pickBoat(s.stage); s.box = makeBox(s.boat); s.box.position.copy(s.pos); s.box.rotation.y = rand(-0.5, 0.5); scene.add(s.box);
}

// ---------- sharks ----------
function makeBear() {
  const g = new THREE.Group(), fur = mat(THEME.shark), dark = mat(0x222222);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur); body.scale.set(1.05, 0.95, 1.7); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), fur); head.position.set(0, 0.55, 1.75); g.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(0xe8e4d8)); snout.scale.set(1, 0.8, 1.2); snout.position.set(0, 0.38, 2.3); g.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), dark); nose.position.set(0, 0.48, 2.62); g.add(nose);
  const legs = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), fur); ear.position.set(sx * 0.42, 1.08, 1.6); g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), dark); eye.position.set(sx * 0.25, 0.72, 2.25); g.add(eye);
    for (const sz of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(sx * 0.6, -0.45, sz * 0.95);
      const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.85), fur); lm.position.y = -0.4; leg.add(lm);
      g.add(leg); legs.push(leg);
    }
  }
  const tail = new THREE.Group(); tail.position.z = -1.7; const tm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fur); tail.add(tm); g.add(tail);
  const zzz = label('Zzz', { w: 1.6, h: 0.8, bg: null, color: '#e3f2fd', font: 'bold 120px system-ui', px: 256 }); zzz.position.y = 2.2; g.add(zzz);
  g.userData = { tail, zzz, legs };
  return g;
}
function zzzLabel(y) { const z = label('Zzz', { w: 1.6, h: 0.8, bg: null, color: '#e3f2fd', font: 'bold 120px system-ui', px: 256 }); z.position.y = y; return z; }
function makeEel() {
  const g = new THREE.Group(), skin = mat(THEME.shark), spot = mat(0xc0ca33), segs = [];
  for (let i = 0; i < 10; i++) {
    const r = 0.42 - i * 0.03;
    const sg = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 3 === 1 ? spot : skin); sg.position.z = 1.6 - i * 0.55; g.add(sg); segs.push(sg);
  }
  for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0xffeb3b)); eye.position.set(sx * 0.25, 0.2, 1.9); g.add(eye); }
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.4), mat(0x7b1f1f)); jaw.position.set(0, -0.12, 1.95); g.add(jaw);
  const zzz = zzzLabel(1.4); g.add(zzz);
  g.userData = { tail: new THREE.Group(), zzz, segs };
  return g;
}
function makeEagle() {
  const g = new THREE.Group(), brown = mat(0x5d4037), white = mat(0xffffff), yellow = mat(0xffb300);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), brown); body.scale.set(0.9, 0.8, 1.7); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), white); head.position.set(0, 0.35, 1.15); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), yellow); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.28, 1.65); g.add(beak);
  for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), mat(0x000000)); eye.position.set(sx * 0.2, 0.45, 1.45); g.add(eye); }
  const wings = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.45, 0.15, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.1), brown); wing.position.x = sx * 1.2; piv.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.9), mat(0x3e2723)); tip.position.x = sx * 2.6; piv.add(tip);
    piv.userData.side = sx; g.add(piv); wings.push(piv);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), white); tail.position.z = -1.2; g.add(tail);
  for (const sx of [-1, 1]) { const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 6), yellow); claw.position.set(sx * 0.2, -0.55, 0.2); claw.rotation.x = Math.PI; g.add(claw); }
  const zzz = zzzLabel(1.6); zzz.visible = false; g.add(zzz);
  g.userData = { tail: new THREE.Group(), zzz, wings };
  return g;
}
function makeTrex() {
  const g = new THREE.Group(), skin = mat(THEME.shark), belly = mat(0x9ccc65), white = mat(0xffffff);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin); body.scale.set(0.95, 1, 1.6); body.position.set(0, 2.5, 0); body.rotation.x = -0.25; g.add(body);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), belly); bl.scale.set(0.9, 0.9, 1.3); bl.position.set(0, 2.25, 0.25); g.add(bl);
  const tail = new THREE.Group(); tail.position.set(0, 2.4, -1.4); g.add(tail);
  const tm = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.2, 10), skin); tm.rotation.x = -Math.PI / 2 - 0.15; tm.position.z = -1.5; tail.add(tm);
  const head = new THREE.Group(); head.position.set(0, 3.6, 1.6); g.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 1.5), skin); skull.position.z = 0.4; head.add(skull);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.35, -0.2); head.add(jaw);
  const jm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 1.3), skin); jm.position.set(0, -0.12, 0.6); jaw.add(jm);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), white); t.position.set(sx * 0.35, -0.45, 0.3 + i * 0.3); t.rotation.x = Math.PI; head.add(t); }
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xffeb3b)); eye.position.set(sx * 0.42, 0.25, 0.2); head.add(eye);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.6), skin); arm.position.set(sx * 0.6, 2.6, 1.2); arm.rotation.x = 1; g.add(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.6, 2, -0.1);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.28, 2), skin); thigh.position.y = -1; leg.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.9), skin); foot.position.set(0, -1.95, 0.25); leg.add(foot);
    g.add(leg); legs.push(leg);
  }
  const zzz = zzzLabel(5); g.add(zzz);
  g.userData = { tail, zzz, legs, jaw };
  return g;
}
function makeOctopus() {
  const g = new THREE.Group(), skin = mat(THEME.shark), dark = mat(0x8e1f1f), arms = [];
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin); head.scale.set(1, 1.25, 1.05); head.position.y = 0.9; g.add(head);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), dark); const a = i * 1.1; sp.position.set(Math.sin(a) * 0.8, 1.4 + (i % 2) * 0.35, Math.cos(a) * 0.75 - 0.15); g.add(sp); }
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat(0xffffff)); eye.position.set(sx * 0.42, 0.75, 0.82); g.add(eye);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(0x000000)); pu.position.set(sx * 0.44, 0.75, 1.03); g.add(pu);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, piv = new THREE.Group();
    piv.position.set(Math.sin(a) * 0.55, 0.1, Math.cos(a) * 0.55); piv.rotation.y = a; g.add(piv);
    let prev = piv;
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Group(); seg.position.z = k ? 0.42 : 0;
      const r = 0.2 - k * 0.04, m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, 0.5, 6), skin);
      m.rotation.x = Math.PI / 2; m.position.z = 0.21; seg.add(m); prev.add(seg); prev = seg;
      if (k === 0) piv.userData.first = seg;
    }
    piv.userData.ph = i * 0.8; arms.push(piv);
  }
  const zzz = zzzLabel(2.8); g.add(zzz);
  g.userData = { tail: new THREE.Group(), zzz, arms };
  return g;
}
// Sea dragon (World 8): a long serpent with horns, a golden spiky back and little fins. Origin = head.
function makeDragon() {
  const g = new THREE.Group(), skin = mat(THEME.shark), gold = mat(0xffc107), belly = mat(0xd7e9a8), wave = [];
  for (let i = 0; i < 12; i++) {
    const seg = new THREE.Group(); seg.position.set(0, 0, -0.9 - i * 0.62); g.add(seg); wave.push(seg);
    const r = 0.7 - i * 0.045;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), skin); b.scale.z = 1.3; seg.add(b);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 10, 8), belly); bl.position.y = -r * 0.3; bl.scale.set(0.9, 0.6, 1.2); seg.add(bl);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, r * 0.9, 4), gold); sp.position.y = r * 1.05; seg.add(sp);
    if (i === 2 || i === 7) for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 4), gold); fin.position.set(sx * r * 1.1, -r * 0.3, 0); fin.rotation.z = sx * 2.2; seg.add(fin);
    }
  }
  const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), gold); tailFin.rotation.x = -Math.PI / 2; tailFin.scale.set(1.4, 1, 0.3); tailFin.position.z = -0.6; wave[wave.length - 1].add(tailFin);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.4), skin); head.position.set(0, 0.1, 0); g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.9), skin); snout.position.set(0, -0.05, 0.95); g.add(snout);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 1.1), mat(0x7b1f1f)); jaw.position.set(0, -0.35, 0.7); g.add(jaw);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(0xffeb3b)); eye.position.set(sx * 0.5, 0.3, 0.45); g.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 6), gold); horn.position.set(sx * 0.35, 0.75, -0.3); horn.rotation.x = -0.7; g.add(horn);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.2, 4), gold); wh.position.set(sx * 0.55, -0.1, 1.1); wh.rotation.z = sx * 1.2; g.add(wh);
  }
  const zzz = zzzLabel(2.2); g.add(zzz);
  g.userData = { tail: new THREE.Group(), zzz, wave, jaw };
  return g;
}
// Orca (World 9): black and white killer whale with a tall fin. Origin = near the nose.
function makeOrca() {
  const g = new THREE.Group(), black = mat(THEME.shark), white = mat(0xf2f5f7);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black); body.scale.set(0.95, 0.85, 2.4); body.position.z = -2.2; g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), white); belly.scale.set(0.75, 0.5, 2); belly.position.set(0, -0.38, -1.9); g.add(belly);
  for (const sx of [-1, 1]) {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), white); patch.scale.set(0.4, 0.6, 1.4); patch.position.set(sx * 0.62, 0.3, -0.8); g.add(patch);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), mat(0x000000)); eye.position.set(sx * 0.62, 0.15, -0.35); g.add(eye);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), black); fl.scale.set(1.4, 0.15, 0.7); fl.position.set(sx * 1.1, -0.5, -1.3); fl.rotation.z = sx * -0.4; g.add(fl);
  }
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2, 4), black); fin.scale.z = 0.25; fin.position.set(0, 1.6, -2.4); fin.rotation.x = -0.15; g.add(fin);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.6), mat(0x7b1f1f)); mouth.position.set(0, -0.2, -0.05); g.add(mouth);
  const tail = new THREE.Group(); tail.position.z = -4.4; g.add(tail);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.45, 1.2, 8), black); stem.rotation.x = Math.PI / 2; stem.position.z = -0.4; tail.add(stem);
  for (const sx of [-1, 1]) { const fk = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), black); fk.scale.set(1.3, 0.12, 0.55); fk.position.set(sx * 0.55, 0, -1); fk.rotation.y = sx * 0.5; tail.add(fk); }
  const zzz = zzzLabel(2.4); g.add(zzz);
  g.userData = { tail, zzz, flukes: true };
  return g;
}
// Lion (World 10): golden body, big brown mane, tail with a tuft. Walks on the sea floor.
function makeLion() {
  const g = new THREE.Group(), fur = mat(THEME.shark), mane = mat(0x8d5524), dark = mat(0x222222);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur); body.scale.set(0.85, 0.8, 1.6); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.75, 1.65); g.add(head);
  const mn = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), mane); mn.scale.set(1, 1, 0.7); head.add(mn);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), fur); face.position.z = 0.4; head.add(face);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat(0xf3dca0)); snout.scale.set(1.2, 0.8, 1); snout.position.set(0, -0.15, 0.82); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), dark); nose.position.set(0, -0.05, 1.05); head.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.3), mat(0x7b1f1f)); jaw.position.set(0, -0.35, 0.8); head.add(jaw);
  const legs = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), fur); ear.position.set(sx * 0.35, 0.45, 0.35); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffeb3b)); eye.position.set(sx * 0.2, 0.12, 0.82); head.add(eye);
    for (const sz of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(sx * 0.5, -0.45, sz * 0.95);
      const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.9), fur); lm.position.y = -0.42; leg.add(lm);
      g.add(leg); legs.push(leg);
    }
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.2, -1.55); g.add(tail);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.4), fur); tm.rotation.x = -1; tm.position.set(0, 0.35, -0.55); tail.add(tm);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mane); tuft.position.set(0, 0.75, -1.1); tail.add(tuft);
  const zzz = zzzLabel(2.2); g.add(zzz);
  g.userData = { tail, zzz, legs, jaw };
  return g;
}
function makeShark() {
  const g = new THREE.Group(), grey = mat(THEME.shark), white = mat(0xe8eef2);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), grey); body.scale.set(0.9, 0.8, 2.6); g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), white); belly.scale.set(0.8, 0.55, 2.3); belly.position.y = -0.25; g.add(belly);
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.3, 4), grey); dorsal.position.set(0, 1.1, -0.2); dorsal.rotation.x = -0.4; g.add(dorsal);
  const tail = new THREE.Group(); tail.position.z = -2.4; g.add(tail);
  const tf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 4), grey); tf.rotation.x = Math.PI / 2; tf.position.z = -0.6; tf.scale.set(0.3, 1.6, 1); tail.add(tf);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.6), grey); fin.position.set(s * 1, -0.3, 0.6); fin.rotation.z = s * -0.4; g.add(fin);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0x000000)); eye.position.set(s * 0.55, 0.25, 1.9); g.add(eye);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.3), mat(0x7b1f1f)); mouth.position.set(0, -0.25, 2.35); g.add(mouth);
  const zzz = label('Zzz', { w: 1.6, h: 0.8, bg: null, color: '#e3f2fd', font: 'bold 120px system-ui', px: 256 }); zzz.position.y = 2.2; g.add(zzz);
  g.userData = { tail, zzz };
  return g;
}
const sharks = [];
STAGES.forEach((st, i) => {
  for (let k = 0; k < st.sharks; k++) {
    const kind = THEME.enemy.kind === 'eel' ? (k % 2 ? 'eagle' : 'eel') : THEME.enemy.kind;
    const scale = { trex: [0.45, 0.7, 1, 1.4, 1.9, 2.7], dragon: [1.6, 1.9, 2.2, 2.5, 2.8, 3.2], orca: [2.2, 2.6, 3, 3.4, 3.8, 4.4], lion: [1.3, 1.5, 1.8, 2.1, 2.4, 2.8] }[kind]?.[i] || 1;
    const y = { shark: 1.2, bear: 1.2, eel: 0.6, eagle: 11, trex: 0, octopus: 1.2, dragon: 0.75 * scale, orca: 0.9 * scale, lion: 1.3 * scale }[kind];
    let home, tries = 0;
    do { home = new THREE.Vector3(rand(-HALF + 6, HALF - 6), y, -i * L - rand(10, L - 8)); }
    while (tries++ < 50 && slots.some(s => s.stage === i && Math.hypot(s.pos.x - home.x, s.pos.z - home.z) < 8 + scale * 3));
    const m = { bear: makeBear, eel: makeEel, eagle: makeEagle, trex: makeTrex, octopus: makeOctopus, dragon: makeDragon, orca: makeOrca, lion: makeLion }[kind]?.() || makeShark();
    m.scale.setScalar(scale); m.position.copy(home); m.rotation.y = rand(0, Math.PI * 2); scene.add(m);
    const catchR = { eel: 1.8, eagle: 2.0, trex: 1.2 + 1.5 * scale, octopus: 2.2, dragon: 1.2 + 0.8 * scale, orca: 1.2 + 0.8 * scale, lion: 1.2 + 1.1 * scale }[kind] || 1.9, catchY = ['trex', 'dragon', 'orca', 'lion'].includes(kind) ? 99 : 1.6;
    sharks.push({ stage: i, home, m, kind, scale, catchR, catchY, ph: rand(0, 6), state: 'sleep', t: 0, speed: moveSpeed(st.rec) * CONFIG.sharkFactor });
  }
});
const stageAt = z => z > 0 ? -1 : Math.min(STAGES.length - 1, Math.floor(-z / L));

// ---------- input ----------
const keys = {};
// touch screen → joystick, keyboard → no joystick. Laptops and tablets can have both, so follow what you use.
const setKb = on => document.body.classList.toggle('kb', on);
setKb(matchMedia('(hover: hover) and (pointer: fine)').matches);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setKb(false); }, true);
const clearInput = () => { for (const k in keys) keys[k] = false; stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
addEventListener('blur', clearInput); // e.g. alt-tab while holding W: don't keep running
addEventListener('keydown', e => {
  if (e.code === 'Escape') document.querySelector('.menu .close')?.click();
  if (uiOpen) return;
  if (/^(Key[WASDE]|Arrow|Space)/.test(e.code)) { setKb(true); if (!e.target.closest?.('button')) e.preventDefault(); } keys[e.code] = true; if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) doAction();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const stick = { x: 0, y: 0, id: null };
const stickEl = $('stick'), knob = $('knob');
stickEl.addEventListener('pointerdown', e => { stick.id = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
const endStick = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);
function moveStick(e) {
  const r = stickEl.getBoundingClientRect(), R = r.width / 2;
  let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  stick.x = dx / R; stick.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
let jumpQueued = false;
// drag anywhere on the screen to turn the camera
let camYaw = 0, camH = null; const drag = { id: null, x: 0, y: 0 };
const cv = renderer.domElement; cv.style.touchAction = 'none';
cv.addEventListener('pointerdown', e => { if (drag.id !== null) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== drag.id) return;
  camYaw -= (e.clientX - drag.x) * 0.008;
  camH = Math.max(3, Math.min(24, (camH ?? defaultCamH()) + (e.clientY - drag.y) * 0.05));
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = e => { if (e.pointerId === drag.id) drag.id = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
const defaultCamH = () => camera.aspect < 1 ? 15 : 10;
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); jumpQueued = true; });
$('act').addEventListener('pointerdown', e => { e.preventDefault(); doAction(); });

// ---------- UI ----------
let toastTimer = 0;
function toast(html, secs = 1.6) { const t = $('toast'); t.innerHTML = html; t.style.opacity = 1; toastTimer = secs; }
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; }; // only touch the page when something changed
function updateHUD() {
  setText($('money'), '$' + fmt(save.money));
  setText($('speed'), '⚡ ' + fmt(save.speed));
  const s = stageAt(player.pos.z);
  setText($('where'), (s < 0 ? '🏠 Base' : STAGES[s].name) + (WORLD > 1 ? ' · W' + WORLD : '')); $('where').style.color = s < 0 ? '#fff' : STAGES[s].color;
  const c = $('carry');
  if (player.carry.length) { c.style.display = 'block'; setText(c, `📦 ${carryNames()} $${fmt(carryValue())}`); } else c.style.display = 'none';
  $('warn').style.display = player.chased ? 'block' : 'none';
  if (OP_SPEED) $('op').style.display = 'block';
  if ($('warn').dataset.w !== String(WORLD)) { $('warn').textContent = `${THEME.enemy.emoji} ${THEME.enemy.plural} ARE CHASING YOU!`; $('warn').dataset.w = String(WORLD); }
  setText($('fishes'), `🐟 ${save.aq.length}/${aqCap()}`);
}

// ---------- actions ----------
let actionTarget = null;
function nearestAction() {
  const p = player.pos;
  if (player.carry.length < capacity() && !player.flying) {
    let best = null, bd = 2.8;
    for (const s of slots) if (s.box) { const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z); if (d < bd) { bd = d; best = s; } }
    if (best) return { kind: 'steal', slot: best, text: 'STEAL' };
  }
  if (Math.hypot(treadUp.x - p.x, treadUp.z - p.z) < treadUp.r) return { kind: 'treadmill', text: `UPGRADE<br>$${fmt(treadmillCost(save.tl))}` };
  const near = o => Math.hypot(o.x - p.x, o.z - p.z) < o.r;
  if (near(sellStand)) {
    if (player.carrying) return { kind: 'sellBoat', text: `SELL<br>$${fmt(carryValue())}` };
    if (save.boats.length) return { kind: 'sellMenu', text: 'SELL<br>BOATS' };
  }
  if (near(dock)) {
    if (player.carrying) return { kind: 'keep', text: player.carry.length > 1 ? 'KEEP<br>BOATS' : 'KEEP<br>BOAT' };
    if (save.boats.length) return { kind: 'fishMenu', text: '🎣<br>FISH' };
  }
  if (near(animalStand) && save.aq.length) return { kind: 'sellAnimals', text: `SELL ALL<br>$${fmt(save.aq.reduce((a, c) => a + c.value, 0))}` };
  if (near(clawStand)) return { kind: 'claw', text: `CLAW<br>$${fmt(clawCost(save.claw))}` };
  if (near(gift) && giftReady()) return { kind: 'gift', text: 'OPEN<br>GIFT' };
  if (near(portal)) {
    const has = questOpen() && (player.carry.some(b => b.name === QUEST.boat) || save.boats.some(b => b.name === QUEST.boat));
    if (has) return { kind: 'quest', text: `GIVE<br>${QUEST.boat.toUpperCase()}` };
    if (portalOpen()) return { kind: 'portal', text: '🌀<br>TRAVEL' };
  }
  if (near(aqUp) && !save.aqUpEnd) return { kind: 'aqUp', text: `UPGRADE<br>$${fmt(aquariumCost(save.aqLvl))}` };
  return null;
}
function doAction() {
  const a = actionTarget; if (!a) return;
  if (a.kind === 'steal') steal(a.slot);
  if (a.kind === 'treadmill') {
    const cost = treadmillCost(save.tl);
    if (save.money < cost) { toast(`Need $${fmt(cost)} 💸`); return; }
    save.money -= cost; save.tl++; drawTreadUp(); store(); toast(`Treadmill LV ${save.tl}!<small>Train ${save.tl}× faster</small>`);
  }
  if (a.kind === 'sellBoat') { const v = carryValue(), n = carryNames(); save.money += v; dropCarried(); store(); toast(`+$${fmt(v)} 💰<small>${n} sold!</small>`); }
  if (a.kind === 'keep') {
    const n = carryNames(); save.boats.push(...player.carry); dropCarried(); drawDock(); store();
    toast(`⚓ ${n} added!<small>Tap FISH to go boat fishing</small>`);
  }
  if (a.kind === 'sellMenu') boatMenu('💰 Sell a boat', 'SELL', i => {
    const [b] = save.boats.splice(i, 1); save.money += b.price; drawDock(); store(); toast(`+$${fmt(b.price)} 💰<small>${b.name} sold!</small>`);
  });
  if (a.kind === 'fishMenu') boatMenu('🎣 Pick a boat to fish with', 'FISH', i => startFishing(save.boats[i]));
  if (a.kind === 'sellAnimals') {
    const v = save.aq.reduce((a, c) => a + c.value, 0), n = save.aq.length;
    save.money += v; save.aq = []; refreshAquarium(); store(); toast(`+$${fmt(v)} 💰<small>Sold ${n} sea creature${n > 1 ? 's' : ''}</small>`);
  }
  if (a.kind === 'claw') {
    const cost = clawCost(save.claw);
    if (save.money < cost) { toast(`Need $${fmt(cost)} 💸`); return; }
    save.money -= cost; save.claw++; drawClaw(); store(); toast(`🦾 Claw LV ${save.claw}!<small>Catch heavier creatures</small>`);
  }
  if (a.kind === 'gift') openGift();
  if (a.kind === 'quest') {
    const ci = player.carry.findIndex(b => b.name === QUEST.boat);
    if (ci >= 0) { diver.remove(player.carriedMeshes[ci]); player.carriedMeshes.splice(ci, 1); player.carry.splice(ci, 1); player.carriedMeshes.forEach((m, i) => m.position.y = 2.9 + i * 1.1); }
    else save.boats.splice(save.boats.findIndex(b => b.name === QUEST.boat), 1);
    save['w' + QUEST.unlock] = true; store(); drawQuest(); drawDock(); if (save.nick) lbSync();
    toast(`🌀 QUEST COMPLETE!<small>The portal to WORLD ${QUEST.unlock} is open!</small>`, 3);
  }
  if (a.kind === 'portal') {
    if (player.carry.length) { toast('Drop your boats first! 📦'); return; }
    worldMenu();
  }
  if (a.kind === 'aqUp') {
    const cost = aquariumCost(save.aqLvl);
    if (save.money < cost) { toast(`Need $${fmt(cost)} 💸`); return; }
    save.money -= cost; save.aqUpEnd = Date.now() + AQUARIUM.upgradeSecs * 1000; drawAq(); store(); toast('⏳ Upgrading aquarium...<small>Wait 5 seconds</small>');
  }
}

// ---------- portal menu ----------
function worldMenu() {
  uiOpen = true; stick.x = stick.y = 0; for (const k in keys) keys[k] = false;
  const info = { 1: '🌊 blue ocean · sharks', 2: '💜 purple sea · faster sharks', 3: '❄️ frozen sea · polar bears', 4: '🌿 kelp sea · eels & eagles', 5: '🌋 volcano sea · T-rexes', 6: '🌋 night volcano · T-rexes · 2 OP orbs', 7: '🐙 deep dark sea · octopuses', 8: '🐉 jade sea · sea dragons', 9: '🐋 icy midnight sea · orcas', 10: '🦁 golden savanna sea · lions' };
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="panel"><h2>🌀 Where to?</h2><div class="list">${otherWorlds().map(w =>
    `<div class="row"><div><b>WORLD ${w}</b><small>${info[w]}</small></div><button data-w="${w}">GO</button></div>`).join('')}</div><button class="close">CLOSE</button></div>`;
  document.body.append(m);
  m.querySelector('.close').onclick = () => { m.remove(); uiOpen = false; };
  m.querySelectorAll('button[data-w]').forEach(bt => bt.onclick = () => {
    save.world = +bt.dataset.w; store(); m.remove();
    $('toast').innerHTML = '🌀 WHOOOSH...'; $('toast').style.opacity = 1;
    setTimeout(() => location.reload(), 600);
  });
}

// ---------- leaderboard + like/subscribe (shared online, /api/board) ----------
if (!save.pid) { save.pid = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join(''); store(); }
const furthest = () => Math.max(...ALL_WORLDS.filter(unlocked));
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let lbData = null, lbState = 'idle', lbLastKey = '';
async function lbSync(extra = {}) {
  lbState = 'loading';
  const body = { id: save.pid, name: save.nick || '', money: Math.floor(save.money), speed: Math.floor(save.speed), world: furthest(), ...extra };
  try {
    const r = await fetch(window.BC_API || '/api/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(r.status);
    lbData = await r.json(); lbState = 'ok';
    lbLastKey = [body.money, body.speed, body.world].join();
  } catch { lbState = 'off'; }
  return lbData;
}
// send your score every 3 minutes while playing (only if it changed and you picked a nickname)
const lbTick = () => { if (save.nick && [Math.floor(save.money), Math.floor(save.speed), furthest()].join() !== lbLastKey) lbSync(); };
setInterval(lbTick, 180000); setTimeout(lbTick, 8000);
function leaderboard() {
  uiOpen = true; stick.x = stick.y = 0; for (const k in keys) keys[k] = false;
  const m = document.createElement('div'); m.className = 'menu'; document.body.append(m);
  let tab = 'money';
  const close = () => { m.remove(); uiOpen = false; };
  const show = v => tab === 'money' ? '$' + fmt(v) : tab === 'speed' ? '⚡ ' + fmt(v) : '🌍 World ' + v;
  const render = () => {
    const d = lbData, list = d && d[tab];
    const rows = lbState === 'off' ? '<div class="row"><small>📡 Leaderboard is offline right now. Try again later!</small></div>'
      : !d ? '<div class="row"><small>Loading...</small></div>'
      : !list.length ? '<div class="row"><small>Nobody here yet — be the first! 🥇</small></div>'
      : list.map((p, i) => `<div class="row${p.me ? ' me' : ''}"><b>${['🥇', '🥈', '🥉'][i] || '#' + (i + 1)} ${esc(p.n)}${p.me ? ' (you)' : ''}</b><b style="color:${tab === 'money' ? '#ffd54a' : tab === 'speed' ? '#7cf3ff' : '#ea80fc'}">${show(p.v)}</b></div>`).join('');
    const mine = { money: save.money, speed: save.speed, world: furthest() }[tab], myRank = list ? list.findIndex(p => p.me) + 1 : 0;
    m.innerHTML = `<div class="panel"><h2>🏆 LEADERBOARD</h2>
      <div class="tabs">${[['money', '💰 Money'], ['speed', '⚡ Speed'], ['world', '🌍 World']].map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="list">${rows}</div>
      ${list && list.length > 5 ? `<small style="text-align:center;opacity:.7">⬇ scroll to see all ${list.length} players</small>` : ''}
      <small style="text-align:center;opacity:.85">You: ${myRank ? `<b>#${myRank}</b> · ` : ''}${show(mine)}</small>
      ${save.nick ? `<small style="text-align:center">Your name: <b>${esc(save.nick)}</b> <button class="mini" id="rename">change</button></small>`
        : `<div class="row"><input id="nick" maxlength="12" placeholder="Nickname (not your real name)" autocomplete="off"><button id="join">JOIN</button></div>`}
      <div class="tabs"><button id="like" class="${d?.liked ? 'on' : ''}">👍 ${d?.liked ? 'Liked' : 'Like'} · ${d ? fmt(d.likes) : '–'}</button><button id="sub" class="${d?.subbed ? 'on' : ''}">🔔 ${d?.subbed ? 'Subscribed' : 'Subscribe'} · ${d ? fmt(d.subs) : '–'}</button></div>
      <button class="close">CLOSE</button></div>`;
    m.querySelector('.close').onclick = close;
    m.querySelector('.row.me')?.scrollIntoView({ block: 'center' });
    m.querySelectorAll('button[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
    const join = m.querySelector('#join');
    if (join) join.onclick = async () => {
      const n = m.querySelector('#nick').value.replace(/[^A-Za-z0-9 _-]/g, '').trim();
      if (n.length < 2) { m.querySelector('#nick').placeholder = '2-12 letters or numbers'; m.querySelector('#nick').value = ''; return; }
      save.nick = n.slice(0, 12); store(); render(); await lbSync();
      if (lbData?.badName) { save.nick = ''; store(); toast('Pick a different name 🙂'); }
      render();
    };
    const rn = m.querySelector('#rename');
    if (rn) rn.onclick = () => { save.nick = ''; store(); render(); };
    m.querySelector('#like').onclick = async () => { if (!d) return; await lbSync({ like: !d.liked }); render(); if (lbData?.liked) toast('👍 Thanks for the like!'); };
    m.querySelector('#sub').onclick = async () => { if (!d) return; await lbSync({ sub: !d.subbed }); render(); if (lbData?.subbed) toast('🔔 Subscribed!<small>Thanks for supporting Be Careful!</small>'); };
  };
  render(); lbSync().then(() => { if (m.isConnected) render(); });
}
$('lb').addEventListener('pointerdown', e => { e.preventDefault(); if (!uiOpen) leaderboard(); });

// ---------- OP speed orb (World 3) ----------
const opOrbs = Array.from({ length: OP_SPEED ? OP_SPEED.count : 0 }, () => {
  const opOrb = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: 0xfff176 }));
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true }));
  opOrb.add(core, shell, glowBall(0xfff176, 8, 0));
  const lb = label('⚡ OP SPEED', { w: 4, h: 1, font: 'bold 72px system-ui', bg: 'rgba(0,0,0,.6)', color: '#fff176' }); lb.position.y = 2.6; opOrb.add(lb);
  opOrb.visible = false; scene.add(opOrb);
  return opOrb;
});
const opRandomDelay = () => (OP_SPEED.minMinutes + Math.random() * (OP_SPEED.maxMinutes - OP_SPEED.minMinutes)) * 60000;
if (OP_SPEED && !save.opAt) save.opAt = Date.now() + opRandomDelay();
function updateOP(dt) {
  if (!OP_SPEED) return;
  const pill = $('op'), n = opOrbs.length;
  if (!opOrbs.some(o => o.visible) && Date.now() >= save.opAt) {
    const z0 = -(STAGES.length - 1) * L;
    opOrbs.forEach((o, i) => { o.position.set(n > 1 ? (i ? 1 : -1) * rand(5, HALF - 6) : rand(-HALF + 6, HALF - 6), 1.6, z0 - rand(15, L - 15)); o.visible = true; });
    toast(n > 1 ? `⚡ ${n} OP SPEEDS appeared on the LEGENDARY stage!` : '⚡ OP SPEED appeared on the LEGENDARY stage!', 2.6);
  }
  const p = player.pos;
  for (const opOrb of opOrbs) {
    if (!opOrb.visible) continue;
    opOrb.rotation.y += dt * 2; opOrb.position.y = 1.6 + Math.sin(elapsed * 3) * 0.4;
    if (!player.flying && Math.hypot(opOrb.position.x - p.x, opOrb.position.z - p.z) < 2.4 && p.y < 3) {
      opOrb.visible = false; save.speed += OP_SPEED.amount;
      const left = opOrbs.filter(o => o.visible).length;
      if (!left) save.opAt = Date.now() + opRandomDelay();
      store();
      toast(`⚡⚡ OP SPEED! ⚡⚡<small>+${fmt(OP_SPEED.amount)} speed${left ? ` · ${left} more to find!` : ''}</small>`, 2.8);
    }
  }
  const left = Math.max(0, (save.opAt - Date.now()) / 1000), up = opOrbs.filter(o => o.visible).length;
  const txt = up ? `⚡OP NOW!${n > 1 ? ' ×' + up : ''}` : `⚡OP ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  if (pill.textContent !== txt) pill.textContent = txt;
}

// ---------- gift ----------
function openGift() {
  const best = save.best || 0, mult = THEME.valueMult;
  const money = Math.round(800 * Math.pow(3, best) * mult), speed = 2000 * (best + 1) * GIFT_SPEED_MULT, boat = pickBoat(best);
  save.money += money; save.speed += speed; save.boats.push(boat);
  save.giftAt = Date.now() + GIFT.everyHours * 3600 * 1000; store(); drawGift(); drawDock();
  uiOpen = true; stick.x = stick.y = 0; for (const k in keys) keys[k] = false;
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="panel" style="text-align:center"><h2>🎁 FREE GIFT!</h2>
    <div class="row"><div><b style="color:#ffd54a">💰 $${fmt(money)}</b></div></div>
    <div class="row"><div><b style="color:#7cf3ff">⚡ +${fmt(speed)} speed</b></div></div>
    <div class="row"><div><b style="color:${STAGES[boat.stage].color}">⛵ ${boat.name}</b><small>${STAGES[boat.stage].name} boat · waiting at the fishing dock</small></div></div>
    <small style="opacity:.8">Next gift in ${GIFT.everyHours} hours</small><button class="close">AWESOME!</button></div>`;
  document.body.append(m);
  m.querySelector('.close').onclick = () => { m.remove(); uiOpen = false; };
}

// ---------- menus & fishing ----------
let uiOpen = false;
function boatMenu(title, verb, pick) {
  uiOpen = true; stick.x = stick.y = 0; for (const k in keys) keys[k] = false;
  const m = document.createElement('div'); m.className = 'menu';
  const list = save.boats.map((b, i) => ({ b, i })).sort((x, y) => y.b.price - x.b.price);
  m.innerHTML = `<div class="panel"><h2>${title}</h2><div class="list">${list.map(({ b, i }) =>
    `<div class="row"><div><b style="color:${STAGES[b.stage].color}">${b.name}</b><small>${STAGES[b.stage].name} · $${fmt(b.price)}</small></div><button data-i="${i}">${verb}</button></div>`).join('')}</div><button class="close">CLOSE</button></div>`;
  document.body.append(m);
  const done = () => { m.remove(); uiOpen = false; };
  m.querySelector('.close').onclick = done;
  m.querySelectorAll('button[data-i]').forEach(bt => bt.onclick = () => { done(); pick(+bt.dataset.i); });
}
function startFishing(boat) {
  uiOpen = true; stick.x = stick.y = 0; for (const k in keys) keys[k] = false;
  openFishing({
    boat, clawLevel: save.claw,
    freeSlots: () => aqCap() - save.aq.length,
    onCatch: c => { save.aq.push(c); refreshAquarium(); store(); },
    onClose: () => { uiOpen = false; },
  });
}
function steal(s) {
  player.carry.push(s.boat); scene.remove(s.box); save.best = Math.max(save.best || 0, s.stage);
  const carried = makeBox(s.boat); carried.scale.setScalar(0.8); carried.position.set(0, 2.9 + (player.carry.length - 1) * 1.1, 0); diver.add(carried); player.carriedMeshes.push(carried);
  s.box = null; s.boat = null;
  if (s.stage === STAGES.length - 1) { s.timer = Infinity; legendSpawned = false; } else s.timer = CONFIG.boxRespawn;
  const st = STAGES[s.stage];
  toast(`<span style="color:${st.color}">${player.carrying.name}</span><small>RUN! ${THEME.enemy.emoji}</small>`);
  for (const sh of sharks) if (sh.stage === s.stage && sh.state === 'sleep') wake(sh);
}
function dropCarried() { for (const m of player.carriedMeshes) diver.remove(m); player.carriedMeshes = []; player.carry = []; }
function wake(sh) { sh.state = 'waking'; sh.t = CONFIG.sharkWakeDelay; sh.m.userData.zzz.userData.draw('❗'); }
function sleepShark(sh) { sh.state = 'return'; sh.m.userData.zzz.userData.draw(''); }

function caught(sh) {
  const st = stageAt(player.pos.z), name = carryNames();
  dropCarried();
  const back = st - 2;
  const target = back < 0 ? new THREE.Vector3(rand(-4, 4), 0, 3) : new THREE.Vector3(rand(-6, 6), 0, -back * L - 4);
  player.flying = { from: player.pos.clone(), to: target, t: 0, dur: 1.4 };
  toast(`${THEME.enemy.bite} ${({ shark: "🦈", bear: "🐻", eel: "🐍", eagle: "🦅", trex: "🦖", octopus: "🐙", dragon: "🐉", orca: "🐋", lion: "🦁" })[sh.kind] || THEME.enemy.emoji}<small>You lost the ${name}${back < 0 ? ' — back to the start line' : ' — flying 2 stages back'}</small>`, 2.4);
  for (const s of sharks) if (s.state !== 'sleep') sleepShark(s);
}

// ---------- Legendary timer ----------
let legendSpawned = false;
function legendLeft() { const e = CONFIG.legendaryEvery * 1000; return (e - (Date.now() % e)) / 1000; }
let lastLegendWindow = Math.floor(Date.now() / (CONFIG.legendaryEvery * 1000));
function updateLegend() {
  const win = Math.floor(Date.now() / (CONFIG.legendaryEvery * 1000));
  if (win !== lastLegendWindow) { lastLegendWindow = win; spawnLegend(); }
  const left = legendLeft(), mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
  const txt = legendSpawned ? 'NOW!' : `${mm}:${ss}`;
  if (legendBoard.userData.last !== txt) {
    legendBoard.userData.last = txt;
    legendBoard.userData.draw([{ text: '👑 LEGENDARY', color: '#ffd54a', font: 'bold 60px system-ui' }, { text: legendSpawned ? 'IS HERE! GO GO GO!' : 'spawns in ' + txt, font: 'bold 64px system-ui' }]);
    $('legend').textContent = '👑 ' + txt;
  }
}
function spawnLegend() {
  const free = slots.filter(s => s.stage === STAGES.length - 1 && !s.box);
  if (!free.length) return;
  const s = free[Math.floor(Math.random() * free.length)]; s.timer = 0; fillSlot(s); legendSpawned = true;
  toast('👑 A LEGENDARY BOAT SPAWNED!', 2.5);
}

// ---------- natural disasters ----------
const NAMES = { tsunami: '🌊 TSUNAMI', tornado: '🌪 TORNADO', sinkhole: '🕳 SINKHOLE', earthquake: '💥 EARTHQUAKE' };
const DIS = { state: 'idle', t: DISASTERS.every, type: null, hazards: [], last: '' };
const disGroup = new THREE.Group(); scene.add(disGroup);
function startWarning(type) {
  for (const h of DIS.hazards) disGroup.remove(h.m); DIS.hazards = [];
  DIS.state = 'warn'; DIS.t = DISASTERS.warning; DIS.type = type || DISASTERS.types[Math.floor(Math.random() * DISASTERS.types.length)];
}
function startDisaster() {
  DIS.state = 'active'; DIS.t = DISASTERS.length; DIS.spawnT = 0; DIS.hazards = [];
  const tp = DIS.type, p = player.pos;
  if (tp === 'tsunami') {
    const g = new THREE.Group();
    const water = new THREE.Mesh(new THREE.BoxGeometry(W + 8, 18, 8), new THREE.MeshLambertMaterial({ color: 0x1565c0, transparent: true, opacity: 0.8 }));
    water.position.y = 9; g.add(water);
    const foam = new THREE.Mesh(new THREE.BoxGeometry(W + 8, 2, 9), mat(0xe3f2fd)); foam.position.y = 18.5; g.add(foam);
    g.position.set(0, 0, END_Z); disGroup.add(g); DIS.hazards.push({ kind: 'wave', m: g });
  }
  if (tp === 'tornado') {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const r = 0.6 + k * 0.7;
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.7, r, 3, 12, 1, true), new THREE.MeshLambertMaterial({ color: 0x90a4ae, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
        c.position.y = 1.5 + k * 3; g.add(c);
      }
      const st = i === 0 && p.z < 0 ? stageAt(p.z) : Math.floor(Math.random() * STAGES.length);
      g.position.set(rand(-HALF + 5, HALF - 5), 0, i === 0 && p.z < 0 ? p.z - 28 : -st * L - rand(10, L - 10));
      disGroup.add(g); DIS.hazards.push({ kind: 'tornado', m: g, chaser: i === 0, dir: rand(0, 6) });
    }
  }
}
function addSinkhole(x, z) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x4e342e })); outer.rotation.x = -Math.PI / 2; outer.position.y = 0.05; g.add(outer);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshBasicMaterial({ color: 0x000000 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.06; g.add(inner);
  g.position.set(x, 0, z); g.scale.setScalar(0.01); disGroup.add(g); DIS.hazards.push({ kind: 'sink', m: g, r: 0, age: 0 });
}
function addCrack(x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 20), new THREE.MeshBasicMaterial({ color: 0x120a05 }));
  m.position.set(x, 0.05, z); m.rotation.y = rand(-1.2, 1.2); m.scale.x = 0.01; disGroup.add(m); DIS.hazards.push({ kind: 'crack', m, w: 0, age: 0 });
}
function endDisaster() {
  for (const h of DIS.hazards) disGroup.remove(h.m);
  DIS.hazards = []; const survived = player.pos.z < 0 && player.inHole;
  toast(`✅ The ${NAMES[DIS.type].split(' ')[1].toLowerCase()} is over!${survived ? '<small>You survived in the safe hole! 🎉</small>' : ''}`, 2.2);
  DIS.state = 'idle'; DIS.t = DISASTERS.every - DISASTERS.warning;
}
function disasterHit() {
  const name = carryNames() || null;
  dropCarried(); player.inHole = null;
  player.flying = { from: player.pos.clone(), to: new THREE.Vector3(rand(-4, 4), 0, 3), t: 0, dur: 1.6 };
  const msg = { tsunami: '🌊 SPLASH!<small>The tsunami washed you to the start line</small>', tornado: '🌪 WHOOSH!<small>The tornado launched you to the start line</small>',
    sinkhole: '🕳 SLURP!<small>The sinkhole sucked you to the start line</small>', earthquake: '💥 AAAH!<small>You fell through the crack to the start line</small>' }[DIS.type];
  toast(msg.replace('</small>', name ? ` and you lost the ${name}</small>` : '</small>'), 2.6);
  for (const s of sharks) if (s.state !== 'sleep') sleepShark(s);
}
function updateDisaster(dt) {
  const p = player.pos, exposed = p.z < 0 && !player.inHole && !player.flying;
  DIS.t -= dt;
  const disEl = $('dis'), watch = $('watch');
  if (DIS.state === 'idle') {
    if (DIS.t <= 0) startWarning();
  } else if (DIS.state === 'warn') {
    const txt = `⚠️ ${NAMES[DIS.type]} in ${Math.ceil(DIS.t)}s!<br><small>JUMP into a safe hole 🕳 (or stay in base)</small>`;
    if (DIS.last !== txt) { disEl.innerHTML = txt; DIS.last = txt; }
    if (DIS.t <= 0) startDisaster();
  } else if (DIS.state === 'active') {
    const sec = Math.min(10, Math.floor(DISASTERS.length - DIS.t) + 1), txt = `⏱ ${sec}`;
    if (DIS.last !== txt) { watch.textContent = txt; DIS.last = txt; }
    DIS.spawnT -= dt;
    if (DIS.type === 'sinkhole' && DIS.spawnT <= 0) {
      DIS.spawnT = 1.6;
      if (p.z < 0) addSinkhole(p.x + rand(-1, 1), p.z + rand(-1, 1));
      addSinkhole(rand(-HALF + 4, HALF - 4), rand(END_Z + 5, -5));
    }
    if (DIS.type === 'earthquake' && DIS.spawnT <= 0) {
      DIS.spawnT = 1.2;
      if (p.z < 0) addCrack(p.x + rand(-1, 1), p.z + rand(-2, 2));
      addCrack(rand(-HALF + 4, HALF - 4), rand(END_Z + 10, -10));
    }
    for (const h of DIS.hazards) {
      if (h.kind === 'wave') {
        h.m.position.z = Math.min(0, h.m.position.z + (-END_Z / (DISASTERS.length - 1)) * dt);
        if (exposed && Math.abs(h.m.position.z - p.z) < 4) { disasterHit(); break; }
      }
      if (h.kind === 'tornado') {
        h.m.rotation.y += dt * 6;
        h.m.children.forEach((c, k) => c.position.x = Math.sin(elapsed * 3 + k) * 0.3 * k);
        if (h.chaser && exposed) {
          const d = new THREE.Vector3(p.x - h.m.position.x, 0, p.z - h.m.position.z), dist = d.length();
          h.m.position.addScaledVector(d.normalize(), Math.min(dist, moveSpeed(save.speed) * 1.08 * dt));
        } else {
          h.dir += rand(-1, 1) * dt; h.m.position.x += Math.cos(h.dir) * 8 * dt; h.m.position.z += Math.sin(h.dir) * 8 * dt;
          h.m.position.x = Math.max(-HALF + 4, Math.min(HALF - 4, h.m.position.x)); h.m.position.z = Math.max(END_Z + 4, Math.min(-4, h.m.position.z));
        }
        if (exposed && Math.hypot(h.m.position.x - p.x, h.m.position.z - p.z) < 3) { disasterHit(); break; }
      }
      if (h.kind === 'sink') {
        h.age += dt; h.r = Math.min(5, h.age * 2.2); h.m.scale.setScalar(Math.max(0.01, h.r)); h.m.rotation.y += dt * 3;
        if (exposed && p.y < 0.5 && Math.hypot(h.m.position.x - p.x, h.m.position.z - p.z) < h.r * 0.85) { disasterHit(); break; }
      }
      if (h.kind === 'crack') {
        h.age += dt; h.w = Math.min(1.8, h.age * 2.2); h.m.scale.x = Math.max(0.01, h.w);
        const a = h.m.rotation.y, lx = p.x - h.m.position.x, lz = p.z - h.m.position.z;
        const u = lx * Math.cos(a) - lz * Math.sin(a), v = lx * Math.sin(a) + lz * Math.cos(a);
        if (exposed && p.y < 0.3 && Math.abs(u) < h.w / 2 + 0.2 && Math.abs(v) < 10) { disasterHit(); break; }
      }
    }
    if (DIS.t <= 0) endDisaster();
  }
  // HUD + glowing holes
  disEl.style.display = DIS.state === 'warn' ? 'block' : 'none';
  watch.style.display = DIS.state === 'active' ? 'block' : 'none';
  const nd = $('nextdis'), left = DIS.state === 'idle' ? DIS.t + DISASTERS.warning : DIS.state === 'warn' ? DIS.t : 0;
  const ntxt = DIS.state === 'active' ? '🌪 NOW!' : `🌪 ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  if (nd.textContent !== ntxt) nd.textContent = ntxt;
  const glow = DIS.state !== 'idle';
  for (const h of holes) h.ring.material.color.setHex(glow ? (Math.sin(elapsed * 8) > 0 ? 0xffeb3b : 0xff9800) : 0x6b5a3a);
}

// ---------- main loop ----------
const clock = new THREE.Clock(); let saveT = 0, elapsed = 0;
const FAR = 160;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function frame() {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05); elapsed += dt;
  if (!uiOpen) updateQuality(raw * 1000);
  const p = player.pos;
  let mx = 0, mz = 0, moving = false;

  if (player.flying) {
    const f = player.flying; f.t += dt; const k = Math.min(1, f.t / f.dur);
    p.lerpVectors(f.from, f.to, k); p.y = Math.sin(k * Math.PI) * 18;
    diver.rotation.x = k * Math.PI * 4;
    if (k >= 1) { player.flying = null; diver.rotation.x = 0; p.y = 0; player.vy = 0; player.climbing = false; player.hop = null; }
  } else if (!uiOpen) {
    mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
    mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
    const len = Math.hypot(mx, mz);
    if (len > 0.15 && !player.inHole) {
      moving = true; const n = Math.min(1, len) / len, sp = moveSpeed(save.speed);
      const c = Math.cos(camYaw), si = Math.sin(camYaw), wx = mx * c + mz * si, wz = -mx * si + mz * c;
      p.x += wx * n * sp * dt; p.z += wz * n * sp * dt;
      player.facing = Math.atan2(wx, wz);
    }
    p.x = Math.max(-HALF + 1, Math.min(HALF - 1, p.x)); p.z = Math.max(END_Z + 1, Math.min(BASE_BACK - 1, p.z));
    if ((keys.Space || jumpQueued) && player.onGround) {
      player.vy = player.inHole ? 13 : 11; player.onGround = false;
      if (player.inHole) {
        // hop out sideways (where the joystick points, or the way you face) so you don't land back in the same hole
        const c = Math.cos(camYaw), si = Math.sin(camYaw);
        let hx = len > 0.15 ? mx * c + mz * si : Math.sin(player.facing), hz = len > 0.15 ? -mx * si + mz * c : Math.cos(player.facing);
        const hl = Math.hypot(hx, hz) || 1; player.hop = { x: hx / hl * 6, z: hz / hl * 6 };
        player.leftHole = player.inHole; player.inHole = null; player.climbing = true; toast('Climbed out!', 0.8);
      }
    }
    jumpQueued = false;
    const wasAir = !player.onGround;
    player.vy -= 22 * dt; p.y += player.vy * dt;
    if (player.hop) { p.x += player.hop.x * dt; p.z += player.hop.z * dt; p.x = Math.max(-HALF + 1, Math.min(HALF - 1, p.x)); p.z = Math.max(END_Z + 1, Math.min(BASE_BACK - 1, p.z)); }
    if (player.leftHole && Math.hypot(player.leftHole.pos.x - p.x, player.leftHole.pos.z - p.z) > 2.6) player.leftHole = null;
    if (player.climbing && p.y > 0) player.climbing = false; // still rising out of the hole: don't 'land' on the rim yet
    const floorY = player.inHole || player.climbing ? HOLE_Y : 0;
    if (p.y <= floorY) {
      p.y = floorY; player.vy = 0; player.onGround = true; player.hop = null;
      // landing from a jump on a safe hole = you're inside it
      if (wasAir && !player.inHole) {
        const h = holes.find(h => h !== player.leftHole && Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < 2.1);
        if (h) { player.inHole = h; p.x = h.pos.x; p.z = h.pos.z; p.y = HOLE_Y; toast('🕳 SAFE in the hole!<small>Jump to climb out</small>', 1.6); }
      }
    }
  }

  // treadmill
  const onTread = !player.flying && Math.abs(p.x - tread.x) < tread.w / 2 && Math.abs(p.z - tread.z) < tread.d / 2 && p.y < 0.5;
  if (onTread) { save.speed += CONFIG.trainPerSec * save.tl * TRAIN_MULT * dt; p.y = 0.45; moving = true; player.facing = Math.PI; }

  // aquarium upgrade timer + fish swimming
  if (save.aqUpEnd) {
    if (Date.now() >= save.aqUpEnd) { save.aqUpEnd = 0; save.aqLvl++; store(); toast(`🐟 Aquarium upgraded!<small>Now holds ${aqCap()}</small>`); }
    if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) drawAq();
  }
  for (const sp of aqSprites) {
    const u = sp.userData, ph = elapsed * u.sp + u.ph;
    sp.position.set(AQ.x + Math.sin(ph) * (AQ.w / 2 - 0.8), AQ.y - AQ.h / 2 + u.y + Math.sin(ph * 2.3) * 0.2, u.z);
    sp.scale.x = (Math.cos(ph) > 0 ? -1 : 1) * u.sc;
  }

  updateDisaster(dt);
  updateOP(dt);

  // gym
  const onGym = !player.flying && !player.carry.length && Math.abs(p.x - gym.x) < gym.w / 2 && Math.abs(p.z - gym.z) < gym.d / 2 && p.y < 0.5;
  gymParts.db.visible = onGym;
  if (onGym && save.strength < 100) {
    const before = Math.floor(save.strength);
    save.strength = Math.min(100, save.strength + 100 / GYM.secondsToMax * dt);
    if (Math.floor(save.strength) !== before) drawGym();
    if (save.strength >= 100) { store(); toast('💪 MAX STRENGTH!<small>You can carry 2 boats now!</small>', 2.6); }
  }
  // gift + portal
  giftBox.rotation.y += dt * (giftReady() ? 2 : 0.3); giftBox.position.y = giftReady() ? Math.abs(Math.sin(elapsed * 3)) * 0.5 : 0;
  if (Math.floor(elapsed) !== Math.floor(elapsed - dt)) drawGift();
  portalRing.rotation.z += dt * 1.5; portalCore.material.opacity = 0.4 + Math.sin(elapsed * 4) * 0.15;

  // diver pose
  diver.position.copy(p);
  let dr = player.facing - diver.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); diver.rotation.y += dr * Math.min(1, dt * 12);
  const sw = moving ? Math.sin(elapsed * 14) * 0.7 : 0;
  legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
  arms[0].rotation.x = player.carrying ? -2.8 : -sw; arms[1].rotation.x = player.carrying ? -2.8 : sw;
  if (gymParts.db.visible) { const lift = -1.4 - Math.abs(Math.sin(elapsed * 4)) * 1.4; arms[0].rotation.x = arms[1].rotation.x = lift; gymParts.db.position.set(0, 2.2 + Math.abs(Math.sin(elapsed * 4)) * 1.1, 0.45); legs[0].rotation.x = legs[1].rotation.x = 0; }

  // boxes respawn
  for (const s of slots) if (!s.box && s.timer !== Infinity) { s.timer -= dt; if (s.timer <= 0) fillSlot(s); }
  updateLegend();

  // sharks
  const pStage = stageAt(p.z);
  player.chased = false;
  for (const sh of sharks) {
    const m = sh.m, ud = m.userData;
    ud.tail.rotation.y = Math.sin(elapsed * (sh.state === 'chase' ? 14 : 3) + sh.home.x) * 0.5;
    const chasing = sh.state === 'chase';
    if (ud.legs) ud.legs.forEach((lg, k) => lg.rotation.x = chasing ? Math.sin(elapsed * (sh.kind === 'trex' ? 9 : 16) + k * Math.PI) * 0.8 : 0);
    if (ud.segs) ud.segs.forEach((sg, k) => sg.position.x = Math.sin(elapsed * (chasing ? 12 : 3) - k * 0.7) * 0.06 * k);
    if (ud.wings) ud.wings.forEach(w => w.rotation.z = w.userData.side * Math.sin(elapsed * (chasing ? 14 : 5) + sh.ph) * 0.5);
    if (ud.arms) ud.arms.forEach(a => { const w = Math.sin(elapsed * (chasing ? 10 : 2.5) + a.userData.ph); a.rotation.x = 0.5 + w * 0.35; let s = a.userData.first; while (s) { s.rotation.x = 0.25 + w * 0.2; s = s.children.find(c => c.isGroup); } });
    if (ud.wave) ud.wave.forEach((sg, k) => sg.position.x = Math.sin(elapsed * (chasing ? 9 : 2) - k * 0.55) * 0.08 * k);
    if (ud.flukes) ud.tail.rotation.set(Math.sin(elapsed * (chasing ? 8 : 2) + sh.ph) * 0.35, 0, 0);
    if (ud.jaw) ud.jaw.rotation.x = chasing ? 0.25 + Math.abs(Math.sin(elapsed * 6)) * 0.4 : 0.05;
    if (sh.kind === 'eagle' && sh.state === 'sleep') {
      // eagles don't sleep: they circle high above their stage
      const a = elapsed * 0.6 + sh.ph;
      m.position.set(sh.home.x + Math.cos(a) * 6, sh.home.y + Math.sin(elapsed + sh.ph) * 0.5, sh.home.z + Math.sin(a) * 6);
      m.rotation.y = -a; m.rotation.z = 0.3;
      if (player.carrying && pStage === sh.stage && !player.flying) wake(sh);
      continue;
    }
    if (sh.state === 'sleep') {
      m.position.y = sh.home.y + Math.sin(elapsed * 1.5 + sh.home.z) * 0.15;
      ud.zzz.visible = true; if (ud.zzz.userData.last !== 'z') { ud.zzz.userData.draw('Zzz'); ud.zzz.userData.last = 'z'; }
      ud.zzz.position.y = 2.2 + (elapsed % 2) * 0.3;
      // carrying a boat through a shark's stage wakes it too
      if (player.carrying && pStage === sh.stage && !player.flying) wake(sh);
      continue;
    }
    ud.zzz.userData.last = '';
    if (sh.state === 'waking') { sh.t -= dt; m.rotation.z = 0; if (sh.kind !== 'eagle') m.position.y = sh.home.y + Math.abs(Math.sin(elapsed * 20)) * 0.4 * sh.scale; if (sh.t <= 0) { sh.state = 'chase'; ud.zzz.visible = false; } continue; }
    if (sh.state === 'chase') {
      // give up when you're home, lost the boat, or more than a stage closer to base
      if (!player.carrying || player.flying || pStage < 0 || pStage < sh.stage - 1) { sleepShark(sh); continue; }
      player.chased = true;
      const py = 1.2 + p.y * 0.5, hd = Math.hypot(p.x - m.position.x, p.z - m.position.z);
      // eagles fly high, then dive into the water fast when they're close
      const ty = sh.kind === 'eagle' ? (hd > 9 ? sh.home.y : py) : (sh.kind === 'shark' || sh.kind === 'bear' || sh.kind === 'octopus') ? py : sh.home.y;
      if (hd < sh.catchR && Math.abs(m.position.y - py) < sh.catchY) { caught(sh); break; }
      if (sh.kind === 'eagle') {
        // fly toward you, then dive down fast (but you can still outrun it if you're fast enough)
        const hx = p.x - m.position.x, hz = p.z - m.position.z, step = Math.min(hd, sh.speed * dt);
        if (hd > 0.01) { m.position.x += hx / hd * step; m.position.z += hz / hd * step; }
        const dy = ty - m.position.y, vy = dy < 0 ? 14 : 7;
        m.position.y += Math.sign(dy) * Math.min(Math.abs(dy), vy * dt);
        m.rotation.y = Math.atan2(hx, hz); m.rotation.x = dy < -0.5 ? 0.6 : 0;
      } else {
        const dir = new THREE.Vector3(p.x, ty, p.z).sub(m.position), d = dir.length();
        dir.normalize(); m.position.addScaledVector(dir, Math.min(d, sh.speed * dt));
        m.rotation.y = Math.atan2(dir.x, dir.z);
      }
      continue;
    }
    if (sh.state === 'return') {
      const dir = sh.home.clone().sub(m.position), d = dir.length();
      if (d < 0.3) { sh.state = 'sleep'; m.rotation.x = 0; continue; }
      dir.normalize(); m.position.addScaledVector(dir, Math.min(d, sh.speed * 0.5 * dt)); m.rotation.y = Math.atan2(dir.x, dir.z);
    }
  }

  // ambient
  weeds.forEach((w, i) => { w.rotation.z = Math.sin(elapsed * 1.3 + w.userData.ph) * 0.15; w.updateMatrix(); weedMesh.setMatrixAt(i, w.matrix); });
  weedMesh.instanceMatrix.needsUpdate = true;
  const bp = bubbleGeo.attributes.position.array;
  for (let i = 1; i < bp.length; i += 3) { bp[i] += dt * 1.5; if (bp[i] > 25) bp[i] = 0; }
  bubbleGeo.attributes.position.needsUpdate = true;
  if (Math.floor(elapsed * 15) !== Math.floor((elapsed - dt) * 15)) drawTV(elapsed);

  // action button
  actionTarget = nearestAction();
  const act = $('act');
  if (actionTarget && !uiOpen) { act.style.display = 'flex'; if (act.dataset.t !== actionTarget.text) { act.innerHTML = actionTarget.text; act.dataset.t = actionTarget.text; } } else act.style.display = 'none';

  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').style.opacity = 0; }
  saveT += dt; if (saveT > 2) { saveT = 0; store(); }
  updateHUD();

  // camera (further back on portrait phones)
  const portrait = camera.aspect < 1, cd = portrait ? 19 : 14, ch = camH ?? defaultCamH();
  const sy = Math.sin(camYaw), cy = Math.cos(camYaw), py = Math.max(0, p.y);
  camPos.set(p.x + sy * cd, ch + py * 0.4, p.z + cy * cd);
  camPos.x = Math.max(-HALF + 3, Math.min(HALF - 3, camPos.x)); camPos.z = Math.max(END_Z + 3, camPos.z);
  camera.position.lerp(camPos, Math.min(1, dt * 6));
  if (DIS.state === 'active' && DIS.type === 'earthquake') camera.position.add(new THREE.Vector3(rand(-0.4, 0.4), rand(-0.3, 0.3), rand(-0.4, 0.4)));
  camLook.set(p.x - sy * 6, 1 + py * 0.5, p.z - cy * 6);
  camera.lookAt(camLook);

  for (const oc of occluders) {
    const op = oc.o.position, cx = camera.position.x, cz = camera.position.z, dx = p.x - cx, dz = p.z - cz;
    const t = ((op.x - cx) * dx + (op.z - cz) * dz) / (dx * dx + dz * dz || 1);
    const f = t > -0.1 && t < 0.92 && Math.hypot(cx + dx * t - op.x, cz + dz * t - op.z) < oc.hw + 1.5;
    if (f !== oc.faded) { oc.faded = f; setFade(oc.o, f); }
  }
  // boxes and animals this far away are hidden by the water anyway: don't draw them
  const seen = o => Math.hypot(o.position.x - camera.position.x, o.position.z - camera.position.z) < FAR;
  for (const s of slots) if (s.box) s.box.visible = seen(s.box);
  for (const sh of sharks) sh.m.visible = seen(sh.m);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- start ----------
slots.forEach(s => { if (s.timer !== Infinity) fillSlot(s); });
function begin() {
  window.trackEvent?.('game_start', { world: WORLD });
  $('start').style.display = 'none';
  if (!save.started) { save.started = true; save.speed = CONFIG.startSpeed; store(); toast('⚡ 10,000 SPEED!<small>Go steal a boat from Common!</small>', 2.5); }
  else toast('Welcome back! 🤿', 1.5);
}
if (save.started) { $('start').querySelector('p:nth-of-type(2)').textContent = 'Welcome back, diver!'; $('yes').textContent = 'PLAY'; }
$('yes').onclick = begin;
camera.position.set(0, 10, 36);
requestAnimationFrame(frame);
window.__bc = { quality: () => ({ resScale, ...Q }), opOrbs, opOrb: opOrbs[0], lbSync, leaderboard, openGift, player, camera, sharks, slots, save, startFishing, refreshAquarium, holes, DIS, startWarning, setYaw: y => { camYaw = y; } };
