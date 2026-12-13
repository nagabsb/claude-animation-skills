// Tokoh "chat-duluan": versi kasual dari makeHuman (rangka & sendi SAMA dengan human.js,
// jadi setPose / lerpPose / ikArm tetap jalan). Mulut selalu tertutup (VO = narator).
import * as THREE from 'three';
import { torsoShell, torsoR, TORSO_SX, TORSO_SZ } from './human.js';

// shell badan dengan celah di depan (kemeja / kardigan / jaket terbuka)
function openShell(y0, y1, off, gap = 0.32, rows = 30) {
  const pts = [];
  for (let i = 0; i <= rows; i++) { const y = y0 + (y1 - y0) * i / rows; pts.push(new THREE.Vector2(torsoR(y) + (typeof off === 'function' ? off(y) : off), y)); }
  const g = new THREE.LatheGeometry(pts, 64, gap, Math.PI * 2 - gap * 2);
  g.scale(TORSO_SX, 1, TORSO_SZ); g.computeVertexNormals(); return g;
}
import { fabricTexture, skinTexture, rng } from './textures.js';

const FAB = fabricTexture(23);
const SKINB = skinTexture(8);
const shadowAll = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
export const cloth = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, bumpMap: FAB, bumpScale: 0.3, ...o });
const skinMat = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.45, sheenColor: new THREE.Color(0xffd2bc), sheenRoughness: 0.5, bumpMap: SKINB, bumpScale: 0.35, clearcoat: 0.06 });
const hairMat = (color, gloss = 0.5) => new THREE.MeshPhysicalMaterial({ color, roughness: gloss, clearcoat: 0.35, clearcoatRoughness: 0.4, bumpMap: FAB, bumpScale: 1.4 });
const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });

function sph(r, mat, pos = [0, 0, 0], scl = [1, 1, 1], seg = 32) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
  m.position.set(...pos); m.scale.set(...scl); return m;
}
function cap(r, len, mat, seg = 20) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, seg), mat);
  m.position.y = -len / 2; return m;
}
function box(w, h, d, mat, p = [0, 0, 0], r = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(...p); m.rotation.set(...r); return m;
}

// ---------- tekstur batik (kawung) untuk daster ----------
let _batik;
export function batikTexture() {
  if (_batik) return _batik;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#8a4a1f'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 64 + 32, cy = y * 64 + 32;
    g.fillStyle = '#e08a34';
    for (const [dx, dy] of [[0, -14], [0, 14], [-14, 0], [14, 0]]) { g.beginPath(); g.ellipse(cx + dx, cy + dy, dx ? 12 : 6, dy ? 12 : 6, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#3b1d0b'; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f2c27a'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4); t.colorSpace = THREE.SRGBColorSpace;
  return (_batik = t);
}

// ---------- kepala ----------
function buildHead(o, M) {
  const head = new THREE.Group();
  const P = {};
  const fem = !!o.female;
  head.add(sph(0.1, M.skin, [0, 0.095, 0], [0.88, 1.1, 1.0], 48));
  head.add(sph(0.08, M.skin, [0, 0.06, 0.022], fem ? [0.98, 0.82, 0.96] : [1.05, 0.86, 1.0], 40));
  head.add(sph(fem ? 0.04 : 0.05, M.skin, [0, fem ? 0.026 : 0.02, fem ? 0.058 : 0.062], fem ? [1.05, 0.95, 0.85] : [1.0, 0.9, 0.85], 32));
  head.add(sph(0.068, M.skin, [0, 0.04, 0.02], [fem ? 1.0 : 1.08, 0.75, 1.0], 32));
  // hidung (lebih kecil untuk cewek)
  const nk = fem ? 0.8 : 1;
  head.add(sph(0.016 * nk, M.skin, [0, 0.083, 0.104], [0.85, 1.9, 1.15]));
  head.add(sph(0.018 * nk, M.skin, [0, 0.065, 0.11], [1.25, 0.95, 1.1]));
  // mata: besar & ekspresif (kartun). o.mono = kelopak sedikit lebih turun (Felicia)
  const lidBase = o.mono ? 0.12 : -0.2;
  for (const s of [-1, 1]) {
    const ey = sph(0.019, M.eyeWhite, [s * 0.036, 0.112, 0.078], [1.05, o.mono ? 0.86 : 1, 1]); head.add(ey);
    head.add(sph(0.0105, M.iris, [s * 0.036, 0.112, 0.094], [1, 1, 0.45]));
    head.add(sph(0.0052, M.pupil, [s * 0.036, 0.112, 0.0985], [1, 1, 0.4]));
    head.add(sph(0.0028, M.glint, [s * 0.036 + 0.004, 0.117, 0.1005], [1, 1, 0.4]));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0205, 24, 12, 0, Math.PI * 2, 0, 1.25), M.skin);
    lid.position.set(s * 0.036, 0.112, 0.078); lid.rotation.x = lidBase; head.add(lid); P['lid' + s] = lid;
    if (fem) for (let i = 0; i < 3; i++) { // bulu mata
      const l = box(0.0025, 0.009, 0.002, M.lash, [s * (0.026 + i * 0.008), 0.128, 0.094], [0.3, 0, s * (0.35 + i * 0.25)]); head.add(l);
    }
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(fem ? 0.0034 : 0.0046, 0.032, 4, 8), M.brow);
    brow.scale.z = 0.6; brow.position.set(s * 0.036, 0.138, 0.094); head.add(brow); P['brow' + s] = brow;
    head.add(sph(0.024, M.skin, [s * 0.087, 0.098, -0.005], [0.38, 1, 0.7])); // telinga
  }
  // mulut tertutup: dua belahan yang bisa senyum / cemberut
  const mw = fem ? 0.017 : 0.02;
  for (const s of [-1, 1]) {
    const half = new THREE.Group(); half.position.set(0, 0.032, 0.1045); head.add(half);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.0032, mw, 4, 8), M.lipLine);
    m.rotation.z = Math.PI / 2; m.position.x = s * mw / 2; half.add(m); P['mouth' + s] = half;
  }
  head.add(sph(0.016, M.lip, [0, 0.025, 0.1015], [1.05, 0.3, 0.4])); // bibir bawah
  if (o.blush) for (const s of [-1, 1]) { const b = sph(0.017, M.blush, [s * 0.056, 0.068, 0.0905], [1.2, 0.75, 0.22]); b.rotation.y = s * 0.55; head.add(b); }

  // ---------- rambut ----------
  const H = M.hair;
  const capG = new THREE.SphereGeometry(0.107, 48, 24, 0, Math.PI * 2, 0, 1.5);
  const hairCap = new THREE.Mesh(capG, H); hairCap.scale.set(0.91, 1.1, 1.03); hairCap.position.set(0, 0.104, -0.008); hairCap.rotation.x = -0.4; head.add(hairCap);
  if (o.hairStyle === 'middle') { // Kevin: belah tengah klimis, rata di kepala
    for (const s of [-1, 1]) {
      const sw = sph(0.072, H, [s * 0.036, 0.168, 0.018], [0.78, 0.36, 1.12]); sw.rotation.set(-0.3, 0, s * 0.38); head.add(sw);
      const fr = sph(0.04, H, [s * 0.05, 0.158, 0.07], [0.95, 0.32, 0.6]); fr.rotation.set(-0.5, 0, s * 0.55); head.add(fr);
    }
    for (const s of [-1, 1]) head.add(sph(0.02, H, [s * 0.084, 0.115, -0.004], [0.3, 1.1, 0.9]));
  } else if (o.hairStyle === 'ponytail') { // Felicia: poni tipis + kuncir kuda + scrunchie putih
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.112, 40, 16, -1.0, 2.0, 0.5, 0.36), H);
    bang.scale.set(0.93, 1.1, 1.07); bang.position.set(0, 0.104, -0.002); head.add(bang);
    for (let i = 0; i < 5; i++) { // ujung poni bergerigi halus (menyatu dengan poni)
      const a = -0.5 + i * 0.25;
      const tip = sph(0.016, H, [Math.sin(a) * 0.098, 0.162, Math.cos(a) * 0.1], [1.2, 0.55, 0.35]); tip.rotation.y = a; head.add(tip);
    }
    for (const s of [-1, 1]) { const sd = sph(0.03, H, [s * 0.088, 0.09, 0.0], [0.35, 1.9, 0.7]); head.add(sd); }
    const tieY = 0.14, tieZ = -0.1;
    const scr = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.011, 10, 24), M.scrunchie); scr.position.set(0, tieY, tieZ); scr.rotation.x = 0.5; head.add(scr);
    const tail = new THREE.Group(); tail.position.set(0, tieY, tieZ - 0.01); head.add(tail); P.tail = tail;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.06, -0.05), new THREE.Vector3(0, -0.17, -0.06), new THREE.Vector3(0, -0.27, -0.03)]);
    const tg = new THREE.TubeGeometry(curve, 24, 0.026, 12, false);
    const pa = tg.attributes.position; // runcing ke ujung
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); const k = 1 + y / 0.34; pa.setX(i, pa.getX(i) * Math.max(0.25, k)); }
    tg.computeVertexNormals(); tail.add(new THREE.Mesh(tg, H));
  } else if (o.hairStyle === 'buzz') { // tetangga: cepak
    hairCap.scale.set(0.9, 1.06, 1.01);
  } else if (o.hairStyle === 'curlers') { // ibu kos: rol rambut biru
    for (let i = 0; i < 6; i++) {
      const a = -1.1 + (i % 3) * 1.1, row = i < 3 ? 0 : 1;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.06, 16), M.curler);
      r.position.set(Math.sin(a) * 0.06, 0.19 - row * 0.03, Math.cos(a) * 0.04 - 0.02 - row * 0.05); r.rotation.z = Math.PI / 2; r.rotation.y = a; head.add(r);
    }
  }
  if (o.glasses) { // kacamata bulat bingkai emas
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0026, 8, 32), M.gold); ring.position.set(s * 0.037, 0.112, 0.103); head.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 24), M.lens); lens.position.set(s * 0.037, 0.112, 0.1025); head.add(lens);
      const tmp = box(0.0025, 0.0025, 0.1, M.gold, [s * 0.064, 0.115, 0.055]); head.add(tmp);
    }
    head.add(box(0.02, 0.0025, 0.0025, M.gold, [0, 0.116, 0.106]));
  }
  if (o.airpods) for (const s of [-1, 1]) { head.add(sph(0.007, M.white, [s * 0.088, 0.095, 0.006])); head.add(box(0.004, 0.016, 0.004, M.white, [s * 0.088, 0.083, 0.008])); }

  // ekspresi (mulut tidak pernah membuka)
  function setFace({ brow = 0, lid = 0, smile = 0, browTilt = 0 } = {}) {
    for (const s of [-1, 1]) {
      P['brow' + s].position.y = 0.138 + brow * 0.012;
      P['brow' + s].rotation.z = Math.PI / 2 + s * (0.1 + browTilt * 0.35);
      P['lid' + s].rotation.x = lidBase + lid * 0.9;
      P['mouth' + s].rotation.z = s * smile * 0.45;
    }
  }
  setFace();
  return { head, setFace, P };
}

function fist(mat, side) {
  const g = new THREE.Group();
  g.add(sph(0.045, mat, [0, -0.055, 0.005], [0.85, 1.05, 0.62]));
  for (let i = 0; i < 4; i++) g.add(sph(0.014, mat, [-0.027 + i * 0.018, -0.1, 0.022], [1, 1, 1.2]));
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 4, 8), mat);
  th.position.set(side * -0.03, -0.06, 0.03); th.rotation.set(0.6, 0, side * 0.5); g.add(th);
  return g;
}

// rok plisket / daster: kerucut dengan lipatan
function pleatCone(rTop, rBot, h, mat, pleats = 28, depth = 0.01) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, pleats * 2, 6, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + (Math.round(a / (Math.PI / pleats)) % 2 ? depth / rBot : 0) * ((p.getY(i) + h / 2) / h * -1 + 1);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; return m;
}

// ---------- tokoh lengkap ----------
// o: { skin, hairColor, hairStyle, female, mono, glasses, airpods, blush,
//      top, topType: 'shirt'|'cardigan'|'jacket'|'daster', inner, sleeves: 'rolled'|'long'|'short',
//      bottom, bottomType: 'pants'|'skirt'|'cargo'|'dress', shoes, shoeType: 'sneaker'|'boot'|'sandal', socks, gloves }
export function makePerson(o) {
  const M = {
    skin: skinMat(o.skin), hair: hairMat(o.hairColor || 0x14100e, o.hairStyle === 'middle' ? 0.32 : 0.55),
    brow: plain(o.hairColor || 0x14100e, { roughness: 0.9 }), lash: plain(0x0c0a0a),
    eyeWhite: new THREE.MeshPhysicalMaterial({ color: 0xf4f1ec, roughness: 0.15, clearcoat: 1 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0x3a2416, roughness: 0.2, clearcoat: 1 }),
    pupil: plain(0x0a0606), glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    lipLine: plain(o.female ? 0xc4566a : 0x5a2a22, { roughness: 0.8 }), lip: plain(o.female ? 0xd8707a : 0x9c5a4c, { roughness: 0.45 }),
    blush: new THREE.MeshStandardMaterial({ color: 0xf08a8a, transparent: true, opacity: 0.22, roughness: 0.9, depthWrite: false }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1 }),
    white: plain(0xfafafa, { roughness: 0.3 }), scrunchie: cloth(0xf7f4ee, { bumpScale: 2 }), curler: plain(0x3a7bd5, { roughness: 0.4 }),
    top: o.topType === 'daster' ? new THREE.MeshStandardMaterial({ map: batikTexture(), roughness: 0.9, bumpMap: FAB, bumpScale: 0.6 })
      : cloth(o.top, o.topType === 'cardigan' ? { bumpScale: 3 } : o.topType === 'jacket' ? { roughness: 0.8, bumpScale: 0.7 } : {}),
    inner: cloth(o.inner ?? 0xf4f2ee), bottom: cloth(o.bottom ?? 0x222222), shoe: plain(o.shoes ?? 0xf2f2f2, { roughness: 0.6 }),
    sole: plain(0xe8e4dc, { roughness: 0.7 }), sock: cloth(o.socks ?? 0xf7f7f7), glove: plain(0x18181a, { roughness: 0.8 }),
  };
  const root = new THREE.Group();
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest);
  const j = { root, pelvis, spine, chest };
  const torsoMat = ['shirt', 'cardigan', 'jacket'].includes(o.topType) ? M.inner : M.top;
  spine.add(new THREE.Mesh(torsoShell(-0.18, 0.2, 0), torsoMat));
  const ug = torsoShell(0.18, 0.58, 0); ug.translate(0, -0.2, 0); chest.add(new THREE.Mesh(ug, torsoMat));

  const neck = new THREE.Group(); neck.position.y = 0.36; chest.add(neck);
  const nm = new THREE.Mesh(new THREE.CylinderGeometry(o.female ? 0.042 : 0.048, 0.055, 0.12, 24), M.skin); nm.position.y = 0.04; neck.add(nm);
  const Hd = buildHead(o, M); Hd.head.position.y = 0.085; neck.add(Hd.head);
  j.neck = neck; j.head = Hd.head;

  const longSleeve = o.sleeves === 'long';
  const upperMat = M.top, lowerMat = longSleeve ? M.top : M.skin;
  const handMat = o.gloves ? M.glove : M.skin;
  const skirt = o.bottomType === 'skirt' || o.bottomType === 'dress';
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.205, 0.26, -0.005); chest.add(sh);
    const shw = o.topType === 'jacket' || o.topType === 'shirt' ? 0.012 : 0;
    sh.add(sph(0.062 + shw, upperMat, [0, -0.01, 0]));
    sh.add(cap(0.052 + shw, 0.24, upperMat));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(sph(0.046 + (longSleeve ? shw : 0), lowerMat));
    el.add(cap(0.043 + (longSleeve ? shw * 0.6 : 0), 0.21, lowerMat));
    if (o.sleeves === 'rolled') { const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 10, 24), M.top); cuff.rotation.x = Math.PI / 2; cuff.position.y = 0.01; el.add(cuff); }
    if (o.sleeves === 'short') { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.08, 24, 1, true), M.top); cuff.material.side = THREE.DoubleSide; cuff.position.y = -0.2; sh.add(cuff); }
    if (longSleeve) { const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.012, 8, 20), o.topType === 'cardigan' ? M.top : M.inner); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.235; el.add(cuff); }
    const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
    wr.add(sph(0.037, handMat, [0, 0.005, 0], [1, 1.25, 0.8]));
    wr.add(fist(handMat, s));
    if (o.gloves) for (let i = 0; i < 4; i++) wr.add(sph(0.0115, M.skin, [-0.027 + i * 0.018, -0.112, 0.026]));
    j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr;
    // kaki
    const thighMat = skirt ? M.skin : M.bottom, shinMat = skirt ? M.skin : M.bottom;
    const hip = new THREE.Group(); hip.position.set(s * 0.095, -0.06, 0); pelvis.add(hip);
    hip.add(cap((skirt ? 0.07 : 0.08) + (o.bottomType === 'cargo' ? 0.01 : 0), 0.34, thighMat));
    if (o.bottomType === 'cargo') hip.add(box(0.09, 0.11, 0.05, M.bottom, [s * 0.06, -0.22, 0.02], [0, s * 0.5, 0]));
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    kn.add(sph(skirt ? 0.054 : 0.062, shinMat));
    kn.add(cap(skirt ? 0.048 : 0.058 + (o.bottomType === 'cargo' ? 0.008 : 0), 0.36, shinMat));
    const an = new THREE.Group(); an.position.y = -0.45; kn.add(an);
    if (o.shoeType === 'boot') {
      an.add(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.16, 20), M.shoe));
      an.add(sph(0.06, M.shoe, [0, -0.045, 0.05], [1, 0.7, 2.1])); an.add(box(0.12, 0.025, 0.25, M.glove, [0, -0.085, 0.045]));
    } else if (o.shoeType === 'sandal') {
      an.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.11, 20), M.skin));
      an.add(sph(0.05, M.skin, [0, -0.04, 0.05], [0.95, 0.55, 2.2]));
      an.add(box(0.1, 0.018, 0.25, M.shoe, [0, -0.072, 0.05]));
      an.add(box(0.008, 0.03, 0.06, M.shoe, [0, -0.055, 0.1], [0.5, 0, 0]));
    } else { // sneaker
      if (skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.07, 20), M.sock); sk.position.y = 0.02; an.add(sk); }
      else an.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 20), M.bottom));
      an.add(sph(0.058, M.shoe, [0, -0.035, 0.05], [1.0, 0.7, 2.2]));
      an.add(box(0.115, 0.03, 0.27, M.sole, [0, -0.072, 0.05]));
      for (let i = 0; i < 3; i++) an.add(box(0.05, 0.004, 0.006, M.lipLine, [0, -0.004 - i * 0.004, 0.09 + i * 0.022]));
    }
    j[k + 'Hip'] = hip; j[k + 'Kn'] = kn; j[k + 'An'] = an;
  }

  // ---------- pakaian ----------
  if (o.topType === 'shirt') { // kemeja linen oversize terbuka, kaos putih (badan) terlihat di celah depan
    const up = openShell(-0.16, 0.56, y => 0.016 + Math.max(0, -y) * 0.05, 0.3); up.translate(0, -0.2, 0); chest.add(new THREE.Mesh(up, M.top));
    spine.add(new THREE.Mesh(openShell(-0.22, 0.22, y => 0.02 + Math.max(0, -y) * 0.07, 0.34), M.top));
    for (const s of [-1, 1]) { const col = box(0.075, 0.028, 0.06, M.top, [s * 0.055, 0.35, 0.075], [-0.35, s * 0.4, s * 0.5]); chest.add(col); }
  }
  if (o.topType === 'cardigan') {
    const up = openShell(-0.14, 0.54, 0.014, 0.22); up.translate(0, -0.2, 0); chest.add(new THREE.Mesh(up, M.top));
    spine.add(new THREE.Mesh(openShell(-0.14, 0.22, 0.016, 0.24), M.top));
    for (let i = 0; i < 4; i++) chest.add(sph(0.0065, M.white, [0.034, 0.2 - i * 0.075, 0.108 + (i > 1 ? 0.004 : 0)]));
    const neckl = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0018, 6, 40, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0xe0b85a, metalness: 1, roughness: 0.2 }));
    neckl.position.set(0, 0.355, 0.035); neckl.rotation.set(1.25, 0, Math.PI); chest.add(neckl);
  }
  if (o.topType === 'jacket') { // jaket jeans terbuka + kaos hitam + patch
    const up = openShell(-0.14, 0.56, 0.022, 0.3); up.translate(0, -0.2, 0); chest.add(new THREE.Mesh(up, M.top));
    spine.add(new THREE.Mesh(openShell(-0.16, 0.22, 0.024, 0.32), M.top));
    const PC = [0xd62828, 0xf7c548, 0x2a9d8f, 0xffffff, 0xf77f00];
    const R = rng(4);
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, y = 0.03 + R() * 0.24, ang = s * (0.62 + R() * 0.35);
      const r = torsoR(y + 0.2) + 0.026;
      const pt = box(0.034 + R() * 0.018, 0.03 + R() * 0.018, 0.004, plain(PC[i % PC.length]), [Math.sin(ang) * r * TORSO_SX, y, Math.cos(ang) * r * TORSO_SZ], [0, ang * 0.8, R() - 0.5]);
      chest.add(pt);
    }
    for (const s of [-1, 1]) chest.add(box(0.08, 0.03, 0.05, M.top, [s * 0.06, 0.35, 0.07], [-0.4, s * 0.4, s * 0.5]));
  }
  if (o.topType === 'daster') { // daster batik panjang
    const d = pleatCone(0.2, 0.36, 1.05, M.top, 18, 0.012); d.position.y = -0.3; spine.add(d);
    d.scale.set(1.12, 1, 0.78);
  }
  if (o.bottomType === 'pants' || o.bottomType === 'cargo') {
    spine.add(new THREE.Mesh(torsoShell(-0.18, -0.08, 0.006), M.bottom));
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 40), plain(0x2b1d14)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.13, 0.66, 1); belt.position.y = -0.09; if (o.topType !== 'shirt') spine.add(belt);
  }
  if (o.bottomType === 'skirt') { const sk = pleatCone(0.17, 0.28, 0.4, M.bottom, 18, 0.03); sk.position.y = -0.24; sk.scale.set(1.13, 1, 0.78); spine.add(sk); }
  if (o.female) root.scale.set(0.93, 0.95, 0.93);
  shadowAll(root);

  const human = {
    root, j, M, setFace: Hd.setFace, P: Hd.P,
    setMouth() {}, // narator yang bicara: mulut tokoh tidak pernah gerak
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) {
        const v = p[k] || [0, 0, 0]; j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
  };
  human.setPose({});
  return human;
}

// ---------- empat tokoh ----------
export const KEVIN = { skin: 0xb57a55, hairColor: 0x110c0a, hairStyle: 'middle', glasses: true, airpods: true,
  top: 0xe9dcc2, topType: 'shirt', inner: 0xf6f4ef, sleeves: 'rolled', bottom: 0xc9a77c, bottomType: 'pants', shoes: 0xf7f7f7, shoeType: 'sneaker' };
export const FELICIA = { skin: 0xf3d0ad, hairColor: 0x0e0b0b, hairStyle: 'ponytail', female: true, mono: true, blush: true,
  top: 0xf4b6c8, topType: 'cardigan', inner: 0xfafafa, sleeves: 'long', bottom: 0x8d9097, bottomType: 'skirt', shoes: 0xfbfbfb, shoeType: 'sneaker' };
export const IBUKOS = { skin: 0xa8724f, hairColor: 0x221a16, hairStyle: 'curlers', female: true,
  topType: 'daster', sleeves: 'short', bottomType: 'dress', shoes: 0x3fae5a, shoeType: 'sandal' };
export const TETANGGA = { skin: 0x9a6443, hairColor: 0x0f0d0c, hairStyle: 'buzz', gloves: true,
  top: 0x3f6496, topType: 'jacket', inner: 0x151517, sleeves: 'long', bottom: 0x5a5e3a, bottomType: 'cargo', shoes: 0x2a1c14, shoeType: 'boot' };

// ---------- kucing oren gemuk ----------
export function makeCat() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xe8862c, roughness: 0.95, bumpMap: FAB, bumpScale: 2.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0xb85c14, roughness: 0.95 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6e3c4, roughness: 0.95, bumpMap: FAB, bumpScale: 2 });
  const body = sph(0.13, fur, [0, 0.11, 0], [1.0, 0.82, 1.45]); g.add(body);
  g.add(sph(0.09, cream, [0, 0.08, 0.1], [1.0, 0.85, 1.0]));
  for (let i = 0; i < 4; i++) { const st = sph(0.05, dark, [0, 0.2, -0.12 + i * 0.07], [1.6, 0.25, 0.35]); g.add(st); }
  for (const s of [-1, 1]) { g.add(sph(0.04, fur, [s * 0.07, 0.03, 0.15], [0.9, 0.7, 1.3])); g.add(sph(0.045, fur, [s * 0.08, 0.04, -0.12], [0.9, 0.8, 1.2])); }
  const head = new THREE.Group(); head.position.set(0, 0.24, 0.17); g.add(head);
  head.add(sph(0.095, fur, [0, 0, 0], [1.1, 0.95, 0.95]));
  head.add(sph(0.045, cream, [0, -0.028, 0.068], [1.25, 0.8, 0.8]));
  head.add(sph(0.012, plain(0xf28a9a), [0, -0.008, 0.098]));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.07, 4), fur); ear.position.set(s * 0.058, 0.085, -0.005); ear.rotation.set(-0.15, Math.PI / 4, s * -0.3); head.add(ear);
    head.add(sph(0.022, plain(0xa8e05a, { roughness: 0.15 }), [s * 0.04, 0.012, 0.078], [1, 1, 0.5]));
    head.add(sph(0.012, plain(0x0a0a0a), [s * 0.04, 0.012, 0.088], [0.35, 1.1, 0.5]));
    for (let w = 0; w < 3; w++) head.add(box(0.07, 0.0015, 0.0015, plain(0xffffff), [s * 0.07, -0.025 - w * 0.008, 0.07], [0, s * 0.2, s * (0.1 - w * 0.1)]));
  }
  for (let i = 0; i < 3; i++) head.add(box(0.008, 0.035, 0.004, dark, [-0.02 + i * 0.02, 0.06, 0.07], [0.6, 0, 0]));
  const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.17); g.add(tail);
  const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 0.02, -0.1), new THREE.Vector3(0.14, 0.06, -0.12), new THREE.Vector3(0.2, 0.14, -0.08)]);
  tail.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 24, 0.025, 10, false), fur));
  for (let i = 1; i < 4; i++) { const pp = tc.getPoint(i / 4); const r = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 16), dark); r.position.copy(pp); r.lookAt(tc.getPoint(i / 4 + 0.05).add(tail.position)); tail.add(r); }
  shadowAll(g);
  g.userData = { head, tail };
  g.update = (t, { yaw = 0, pitch = 0 } = {}) => {
    tail.rotation.y = Math.sin(t * 2.2) * 0.35; head.rotation.set(pitch, yaw, 0);
  };
  return g;
}
