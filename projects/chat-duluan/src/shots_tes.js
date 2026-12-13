// TES TOKOH: line-up 4 tokoh + kucing, di dalam kamar sederhana. Hanya untuk cek tampang.
import * as THREE from 'three';
import { cam, place } from './anim.js';
import { makePerson, makeCat, KEVIN, FELICIA, IBUKOS, TETANGGA } from './cast.js';

export const DURATION = 9;
export const CAPTIONS = [];
export const FADES = [];

function room(scene) {
  scene.userData.sky.visible = false;
  scene.background = new THREE.Color(0x2b3a32);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: 0x8fae8b, roughness: 0.95 }));
  wall.position.set(0, 2, -1.2); wall.receiveShadow = true; scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: 0xc9b9a0, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
}
const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };

function lineup({ makeStage }, focus, side = false) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-2, 5, 4], sun: 2.0 });
  room(scene);
  const P = [[makePerson(TETANGGA), -1.05], [makePerson(KEVIN), -0.35], [makePerson(FELICIA), 0.35], [makePerson(IBUKOS), 1.05]];
  for (const [h, x] of P) { h.root.position.set(x, 0, 0); h.root.rotation.y = -x * 0.12; scene.add(h.root); h.setPose(STAND); h.setFace({ smile: 0.4 }); }
  const cat = makeCat(); cat.position.set(0.0, 0, 0.55); cat.rotation.y = 0.5; scene.add(cat);
  const c = cam(focus === null ? 34 : 22);
  return {
    scene, camera: c,
    update(t) {
      cat.update(t, { yaw: -0.3 });
      if (focus === null) place(c, [0, 1.15, 6.4], [0, 0.88, 0]);
      else if (side) place(c, [focus + 0.95, 1.62, 0.55], [focus, 1.6, 0]);
      else place(c, [focus, 1.66, 1.25], [focus, 1.63, 0]);
      return { bloom: 0.2 };
    },
  };
}

export const SHOTS = [
  { start: 0, end: 1.5, build: a => lineup(a, null) },
  { start: 1.5, end: 3, build: a => lineup(a, -0.35) },
  { start: 3, end: 4.5, build: a => lineup(a, 0.35) },
  { start: 4.5, end: 6, build: a => lineup(a, 0.35, true) },
  { start: 6, end: 7.5, build: a => lineup(a, 1.05) },
  { start: 7.5, end: 10, build: a => lineup(a, -1.05) },
];
