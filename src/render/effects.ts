import * as THREE from "three";

export class Effects {
  smoke: THREE.Points;
  debris: THREE.Points;
  private smokeVel: Float32Array;
  private debrisVel: Float32Array;
  private smokeLife: Float32Array;
  exploding = false;

  constructor() {
    const sCount = 80;
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(sCount * 3);
    this.smokeVel = new Float32Array(sCount * 3);
    this.smokeLife = new Float32Array(sCount);
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    this.smoke = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        color: 0xc8c4bc,
        size: 2.4,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.smoke.visible = false;

    const dCount = 48;
    const dGeo = new THREE.BufferGeometry();
    const dPos = new Float32Array(dCount * 3);
    this.debrisVel = new Float32Array(dCount * 3);
    dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
    this.debris = new THREE.Points(
      dGeo,
      new THREE.PointsMaterial({ color: 0xffaa44, size: 1.6, transparent: true, opacity: 0.9 }),
    );
    this.debris.visible = false;
  }

  burstSmoke(origin: THREE.Vector3): void {
    const pos = this.smoke.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.smokeLife.length; i++) {
      pos.setXYZ(i, origin.x, origin.y, origin.z);
      this.smokeVel[i * 3] = (Math.random() - 0.5) * 6;
      this.smokeVel[i * 3 + 1] = Math.random() * 5;
      this.smokeVel[i * 3 + 2] = (Math.random() - 0.5) * 6;
      this.smokeLife[i] = 0.6 + Math.random() * 0.6;
    }
    pos.needsUpdate = true;
    this.smoke.visible = true;
  }

  explode(origin: THREE.Vector3): void {
    this.exploding = true;
    this.burstSmoke(origin);
    const pos = this.debris.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.debrisVel.length / 3; i++) {
      pos.setXYZ(i, origin.x, origin.y, origin.z);
      this.debrisVel[i * 3] = (Math.random() - 0.5) * 40;
      this.debrisVel[i * 3 + 1] = Math.random() * 28;
      this.debrisVel[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    pos.needsUpdate = true;
    this.debris.visible = true;
  }

  update(dt: number): void {
    if (this.smoke.visible) this.adv(this.smoke, this.smokeVel, this.smokeLife, dt, 0.4);
    if (this.debris.visible) {
      const pos = this.debris.geometry.attributes.position as THREE.BufferAttribute;
      let alive = false;
      for (let i = 0; i < pos.count; i++) {
        this.debrisVel[i * 3 + 1] -= 18 * dt;
        pos.setXYZ(
          i,
          pos.getX(i) + this.debrisVel[i * 3] * dt,
          pos.getY(i) + this.debrisVel[i * 3 + 1] * dt,
          pos.getZ(i) + this.debrisVel[i * 3 + 2] * dt,
        );
        if (pos.getY(i) > 0) alive = true;
      }
      pos.needsUpdate = true;
      if (!alive) this.debris.visible = false;
    }
  }

  private adv(
    pts: THREE.Points,
    vel: Float32Array,
    life: Float32Array,
    dt: number,
    drag: number,
  ): void {
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    let any = false;
    for (let i = 0; i < pos.count; i++) {
      life[i] -= dt;
      if (life[i] > 0) {
        any = true;
        vel[i * 3 + 1] += 1.2 * dt;
        pos.setXYZ(
          i,
          pos.getX(i) + vel[i * 3] * dt,
          pos.getY(i) + vel[i * 3 + 1] * dt,
          pos.getZ(i) + vel[i * 3 + 2] * dt,
        );
        vel[i * 3] *= 1 - drag * dt;
      }
    }
    pos.needsUpdate = true;
    pts.visible = any;
    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity = any ? 0.5 : 0;
  }
}

export function createEscort(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(8, 5, 42),
    new THREE.MeshStandardMaterial({ color: 0x4a555c, roughness: 0.6 }),
  );
  hull.position.y = 3;
  g.add(hull);
  const superstruct = new THREE.Mesh(
    new THREE.BoxGeometry(4, 8, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a736c }),
  );
  superstruct.position.set(0, 8, -4);
  g.add(superstruct);
  return g;
}
