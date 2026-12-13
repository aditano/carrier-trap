import * as THREE from "three";

export function createJet(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({
    color: 0x6a7380,
    metalness: 0.55,
    roughness: 0.38,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x2c333c,
    metalness: 0.4,
    roughness: 0.45,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xb08a3a,
    metalness: 0.7,
    roughness: 0.3,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x10222c,
    metalness: 0.9,
    roughness: 0.08,
    transparent: true,
    opacity: 0.78,
    emissive: 0x14364a,
    emissiveIntensity: 0.35,
  });

  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 11.2, 12), body);
  fuse.rotation.x = Math.PI / 2;
  fuse.castShadow = true;
  g.add(fuse);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.2, 12), dark);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 7.4;
  g.add(nose);

  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), gold);
  radome.position.z = 9.4;
  g.add(radome);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), canopyMat);
  canopy.rotation.x = Math.PI;
  canopy.scale.set(1, 0.7, 1.6);
  canopy.position.set(0, 0.55, 2.4);
  g.add(canopy);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.16, 3.4), body);
  wing.position.set(0, -0.15, -0.6);
  wing.rotation.y = 0.08;
  g.add(wing);

  const lexL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 3.8), body);
  lexL.position.set(-1.3, 0.05, 2.2);
  lexL.rotation.z = 0.2;
  g.add(lexL);
  const lexR = lexL.clone();
  lexR.position.x *= -1;
  lexR.rotation.z *= -1;
  g.add(lexR);

  const stab = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 1.6), body);
  stab.position.set(0, 0.1, -5.6);
  g.add(stab);

  for (const x of [-1.15, 1.15]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 1.7), body);
    tail.position.set(x, 1.15, -5.5);
    tail.rotation.z = x > 0 ? -0.18 : 0.18;
    g.add(tail);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 1.7), gold);
    stripe.position.set(x, 2.2, -5.5);
    g.add(stripe);
  }

  const intakeL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 2.4), dark);
  intakeL.position.set(-1.05, -0.45, 1.2);
  g.add(intakeL);
  const intakeR = intakeL.clone();
  intakeR.position.x = 1.05;
  g.add(intakeR);

  for (const x of [-0.55, 0.55]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.4, 10), dark);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(x, -0.2, -6.4);
    g.add(nozzle);
  }

  const flame = new THREE.Group();
  flame.name = "afterburner";
  for (const x of [-0.55, 0.55]) {
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 2.4, 8),
      new THREE.MeshBasicMaterial({ color: 0x7ec8ff, transparent: true, opacity: 0.85 }),
    );
    core.rotation.x = -Math.PI / 2;
    core.position.set(x, -0.2, -8.0);
    flame.add(core);
    const glow = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 3.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6a22, transparent: true, opacity: 0.45 }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, -0.2, -8.4);
    flame.add(glow);
  }
  flame.visible = false;
  g.add(flame);

  const hook = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.8, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x222 }),
  );
  hook.name = "hook";
  hook.position.set(0, -1.1, -5.2);
  hook.rotation.x = 0.5;
  g.add(hook);

  const gear = new THREE.Group();
  gear.name = "gear";
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xdddde2, metalness: 0.6, roughness: 0.3 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111 });
  const mkWheel = (x: number, y: number, z: number) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), strutMat);
    s.position.set(x, y + 0.4, z);
    gear.add(s);
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.1, 6, 10), wheelMat);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, y, z);
    gear.add(w);
  };
  mkWheel(0, -1.7, 2.4);
  mkWheel(-1.4, -1.7, -0.6);
  mkWheel(1.4, -1.7, -0.6);
  g.add(gear);

  const vapor = new THREE.Group();
  vapor.name = "vapor";
  const vMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });
  const vL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 6, 6), vMat);
  vL.rotation.x = Math.PI / 2;
  vL.position.set(-6.2, 0, -4);
  const vR = vL.clone();
  vR.position.x = 6.2;
  vapor.add(vL, vR);
  vapor.visible = false;
  g.add(vapor);

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return g;
}

export function syncJetVisuals(
  jet: THREE.Group,
  opts: { throttle: number; gearDown: boolean; hookDown: boolean; highAlpha: boolean; hooked: boolean },
): void {
  const flame = jet.getObjectByName("afterburner");
  const gear = jet.getObjectByName("gear");
  const hook = jet.getObjectByName("hook");
  const vapor = jet.getObjectByName("vapor");
  if (flame) {
    flame.visible = opts.throttle > 0.86;
    flame.scale.setScalar(0.7 + (opts.throttle - 0.86) * 3);
  }
  if (gear) gear.visible = opts.gearDown;
  if (hook) {
    hook.rotation.x = opts.hookDown ? 0.85 : 0.15;
    if (opts.hooked) hook.rotation.x = 1.25;
  }
  if (vapor) vapor.visible = opts.highAlpha && !opts.hooked;
}
