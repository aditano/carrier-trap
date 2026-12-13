import * as THREE from "three";
import type { TimeOfDay } from "../sim/types";
import { createCarrierMesh, setMeatball } from "./carrierMesh";
import { createEscort, Effects } from "./effects";
import { createJet, syncJetVisuals } from "./jet";
import { createOcean, updateOcean } from "./ocean";

export interface SkyRig {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
}

export class World {
  scene = new THREE.Scene();
  ocean: THREE.Mesh;
  carrier: THREE.Group;
  jet: THREE.Group;
  escorts: THREE.Group[] = [];
  effects = new Effects();
  sky: SkyRig;
  clouds: THREE.Group;
  lights: THREE.PointLight[] = [];

  constructor() {
    this.scene.fog = new THREE.Fog(0x87a8c3, 400, 4200);
    this.ocean = createOcean(1);
    this.scene.add(this.ocean);
    this.carrier = createCarrierMesh();
    this.scene.add(this.carrier);
    this.jet = createJet();
    this.scene.add(this.jet);
    this.scene.add(this.effects.smoke, this.effects.debris);

    this.sky = {
      sun: new THREE.DirectionalLight(0xfff5e0, 2.2),
      hemi: new THREE.HemisphereLight(0x9ec8ff, 0x1c3a2a, 0.7),
      ambient: new THREE.AmbientLight(0x6688aa, 0.35),
    };
    this.sky.sun.position.set(400, 800, 200);
    this.sky.sun.castShadow = true;
    this.sky.sun.shadow.mapSize.set(2048, 2048);
    this.sky.sun.shadow.camera.near = 10;
    this.sky.sun.shadow.camera.far = 2500;
    this.sky.sun.shadow.camera.left = -400;
    this.sky.sun.shadow.camera.right = 400;
    this.sky.sun.shadow.camera.top = 400;
    this.sky.sun.shadow.camera.bottom = -400;
    this.scene.add(this.sky.sun, this.sky.hemi, this.sky.ambient);

    this.clouds = new THREE.Group();
    const cmat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 });
    for (let i = 0; i < 18; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(80 + Math.random() * 70, 8, 6), cmat);
      c.position.set((Math.random() - 0.5) * 3500, 280 + Math.random() * 180, (Math.random() - 0.5) * 3500);
      c.scale.set(1.8, 0.45, 1.2);
      this.clouds.add(c);
    }
    this.scene.add(this.clouds);

    this.escorts.push(createEscort(-420, 380), createEscort(560, 220), createEscort(-280, -640));
    for (const e of this.escorts) this.scene.add(e);

    const deckLight = new THREE.PointLight(0xffddaa, 0, 80);
    deckLight.name = "deckLight";
    this.carrier.add(deckLight);
    deckLight.position.set(-20, 24, -60);
    this.lights.push(deckLight);
  }

  applyTimeOfDay(tod: TimeOfDay): void {
    const fog = this.scene.fog as THREE.Fog;
    if (tod === "night") {
      this.scene.background = new THREE.Color(0x02050a);
      fog.color.set(0x02050a);
      fog.near = 200;
      fog.far = 2200;
      this.sky.sun.intensity = 0.08;
      this.sky.sun.color.set(0x8899bb);
      this.sky.hemi.intensity = 0.08;
      this.sky.ambient.intensity = 0.05;
      this.clouds.visible = false;
      this.lights.forEach((l) => {
        l.intensity = 2.4;
      });
    } else if (tod === "dusk") {
      this.scene.background = new THREE.Color(0x6a3a3a);
      fog.color.set(0x6a4450);
      fog.near = 350;
      fog.far = 3600;
      this.sky.sun.intensity = 1.3;
      this.sky.sun.color.set(0xff8844);
      this.sky.sun.position.set(-200, 120, 400);
      this.sky.hemi.color.set(0xffaa88);
      this.sky.hemi.intensity = 0.45;
      this.sky.ambient.intensity = 0.2;
      this.clouds.visible = true;
      this.lights.forEach((l) => {
        l.intensity = 0.8;
      });
    } else {
      this.scene.background = new THREE.Color(0x87b8d8);
      fog.color.set(0x87b8d8);
      fog.near = 500;
      fog.far = 4800;
      this.sky.sun.intensity = 2.4;
      this.sky.sun.color.set(0xfff5e0);
      this.sky.sun.position.set(400, 800, 200);
      this.sky.hemi.color.set(0x9ec8ff);
      this.sky.hemi.intensity = 0.75;
      this.sky.ambient.intensity = 0.35;
      this.clouds.visible = true;
      this.lights.forEach((l) => {
        l.intensity = 0;
      });
    }
  }

  sync(
    jetPos: THREE.Vector3,
    jetEuler: THREE.Euler,
    carrierPos: THREE.Vector3,
    carrierHeading: number,
    heave: number,
    deckPitch: number,
    jetOpts: Parameters<typeof syncJetVisuals>[1],
    meatball: number,
    waveoff: boolean,
    time: number,
    tod: TimeOfDay,
    chop: number,
  ): void {
    this.jet.position.copy(jetPos);
    this.jet.rotation.set(jetEuler.x, jetEuler.y, jetEuler.z, "YXZ");
    syncJetVisuals(this.jet, jetOpts);
    this.carrier.position.set(carrierPos.x, heave, carrierPos.z);
    this.carrier.rotation.set(deckPitch, carrierHeading, 0, "YXZ");
    setMeatball(this.carrier, meatball, waveoff);
    updateOcean(this.ocean, time, tod, chop);
    this.ocean.position.set(carrierPos.x, 0, carrierPos.z);
    this.effects.update(1 / 60);
    const wake = this.carrier.getObjectByName("wake");
    if (wake) {
      wake.children.forEach((c, i) => {
        c.position.y = 0.35 - heave;
        (c as THREE.Mesh).rotation.z = Math.sin(time * 1.3 + i) * 0.05;
      });
    }
  }
}
