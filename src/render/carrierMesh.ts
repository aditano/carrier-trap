import * as THREE from "three";
import { CARRIER } from "../sim/constants";

export function createCarrierMesh(): THREE.Group {
  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3e464d, metalness: 0.35, roughness: 0.55 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x1a1e22, metalness: 0.2, roughness: 0.7 });
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTexture(),
    roughness: 0.85,
    metalness: 0.1,
  });
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x8b9086, roughness: 0.6 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(CARRIER.beam, CARRIER.hullHeight, CARRIER.length * 0.92), hullMat);
  hull.position.y = CARRIER.hullHeight * 0.35;
  hull.castShadow = true;
  root.add(hull);

  const bow = new THREE.Mesh(new THREE.CylinderGeometry(2, CARRIER.beam * 0.45, 28, 6, 1, false, 0, Math.PI), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.position.set(0, CARRIER.hullHeight * 0.35, CARRIER.length * 0.48);
  root.add(bow);

  const keel = new THREE.Mesh(new THREE.BoxGeometry(CARRIER.beam * 0.7, 6, CARRIER.length * 0.85), boot);
  keel.position.y = 2;
  root.add(keel);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(CARRIER.deckWidth, 1.2, CARRIER.length), deckMat);
  deck.position.y = CARRIER.deckHeight;
  deck.receiveShadow = true;
  deck.castShadow = true;
  root.add(deck);

  const angleZ = -CARRIER.angle;
  const land = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.2, 118),
    new THREE.MeshStandardMaterial({
      color: 0xc9cfc4,
      roughness: 0.9,
      transparent: true,
      opacity: 0.18,
    }),
  );
  land.position.set(-16, CARRIER.deckHeight + 0.7, -70);
  land.rotation.y = angleZ;
  root.add(land);

  for (let i = 0; i < 4; i++) {
    const along = CARRIER.wires[i];
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1a120c, metalness: 0.7, roughness: 0.4 }),
    );
    const yaw = -CARRIER.angle;
    const x = -18 + Math.sin(yaw) * (along + 8);
    const z = -CARRIER.length * 0.48 + 18 + Math.cos(yaw) * (along + 8);
    wire.position.set(x, CARRIER.deckHeight + 0.72, z);
    wire.rotation.y = yaw;
    wire.name = `wire-${i + 1}`;
    root.add(wire);
  }

  const island = new THREE.Group();
  island.position.set(CARRIER.islandX, CARRIER.deckHeight, CARRIER.islandZ);
  const stack = new THREE.Mesh(new THREE.BoxGeometry(CARRIER.islandWidth, CARRIER.islandHeight, CARRIER.islandLength), islandMat);
  stack.position.y = CARRIER.islandHeight * 0.5;
  island.add(stack);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 14), new THREE.MeshStandardMaterial({ color: 0x6e746c }));
  bridge.position.y = CARRIER.islandHeight + 1;
  island.add(bridge);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 16, 6), islandMat);
  mast.position.y = CARRIER.islandHeight + 10;
  island.add(mast);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 2.4), islandMat);
  radar.position.y = CARRIER.islandHeight + 16;
  island.add(radar);
  root.add(island);

  const iflols = buildIflols();
  iflols.position.set(-28, CARRIER.deckHeight + 4.5, -55);
  iflols.rotation.y = -CARRIER.angle;
  iflols.name = "iflols";
  root.add(iflols);

  const wake = new THREE.Group();
  wake.name = "wake";
  const foam = new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0.35 });
  for (let i = 0; i < 18; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(6 + i * 1.4, 14), foam);
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, 0.4, -CARRIER.length * 0.5 - 18 - i * 16);
    wake.add(p);
  }
  root.add(wake);

  return root;
}

function buildIflols(): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 3.4, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x222 }),
  );
  g.add(box);
  const datum = new THREE.Group();
  datum.name = "datums";
  for (let i = -3; i <= 3; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x7CFF8A }),
    );
    s.position.set(i * 0.28, 0.4, 0.4);
    datum.add(s);
  }
  g.add(datum);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc04a }),
  );
  ball.name = "meatball";
  ball.position.set(0, 0.4, 0.45);
  g.add(ball);
  const cut = new THREE.Group();
  cut.name = "cut-lights";
  for (const y of [1.3, -0.5]) {
    const r = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    );
    r.position.set(-1.1, y, 0.4);
    const r2 = r.clone();
    r2.position.x = 1.1;
    cut.add(r, r2);
  }
  cut.visible = false;
  g.add(cut);
  return g;
}

function deckTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 2048;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5c6158";
  ctx.fillRect(0, 0, 1024, 2048);
  ctx.fillStyle = "#555a52";
  for (let y = 0; y < 2048; y += 18) {
    ctx.fillRect(0, y, 1024, 2);
  }
  ctx.strokeStyle = "#e8ece4";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(220, 1800);
  ctx.lineTo(420, 220);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(800, 1800);
  ctx.lineTo(600, 220);
  ctx.stroke();
  ctx.strokeStyle = "#d4a017";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(512, 1900);
  ctx.lineTo(512, 80);
  ctx.stroke();
  ctx.fillStyle = "#e8ece4";
  ctx.font = "bold 90px sans-serif";
  ctx.save();
  ctx.translate(780, 1100);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("TRAP", 0, 0);
  ctx.restore();
  ctx.fillStyle = "#2a2e28";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(280, 1480 - i * 90, 460, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setMeatball(carrier: THREE.Group, offset: number, waveoff: boolean): void {
  const iflols = carrier.getObjectByName("iflols");
  if (!iflols) return;
  const ball = iflols.getObjectByName("meatball");
  if (ball) ball.position.y = 0.4 + offset * 1.15;
  const cut = iflols.getObjectByName("cut-lights");
  if (cut) cut.visible = waveoff;
}
