import * as THREE from "three";
import { GameAudio } from "./audio";
import { Input } from "./input";
import { deg, mpsToFpm, mpsToKt, mToFt, v3 } from "./math";
import { createCarrier, landingAxes, rampWorld, stepCarrier, worldToDeck } from "./sim/carrier";
import { AIRCRAFT, CARRIER, DT, GLIDESLOPE } from "./sim/constants";
import { axes, spawnAircraft, stepAircraft } from "./sim/flight";
import { classifyCrash, evaluateTrap } from "./sim/landing";
import { glideslopeErrorDeg, gradePass, lineupError, lsoCall, meatballOffset, shouldWaveOff } from "./sim/lso";
import { loadBests, MISSIONS, saveBest } from "./sim/missions";
import type { AircraftState, CarrierState, Environment, GradeResult, Mission, PassKind } from "./sim/types";
import { World } from "./render/world";

type Mode = "menu" | "playing" | "paused" | "replay" | "ended";

interface Snap {
  px: number;
  py: number;
  pz: number;
  yaw: number;
  pitch: number;
  roll: number;
  cx: number;
  cz: number;
  heave: number;
  heading: number;
  dpitch: number;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private world = new World();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.2, 12000);
  private chase = new THREE.PerspectiveCamera(62, 1, 0.2, 12000);
  private input = new Input();
  private audio = new GameAudio();
  private mode: Mode = "menu";
  private mission = MISSIONS[0];
  private ac!: AircraftState;
  private carrier!: CarrierState;
  private env!: Environment;
  private acc = 0;
  private elapsed = 0;
  private callout = "";
  private callTimer = 0;
  private wavedOff = false;
  private boltered = false;
  private grade: GradeResult | null = null;
  private gsAccum = 0;
  private lineAccum = 0;
  private samples = 0;
  private sinkAtTrap = 0;
  private replay: Snap[] = [];
  private replayI = 0;
  private endDelay = 0;
  private lastCall = "";
  private camShake = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.camera.position.set(40, 30, -80);
    window.addEventListener("resize", this.onResize);
    this.bindUi();
    this.input.bindTouch(document.getElementById("touch")!);
    this.world.applyTimeOfDay("day");
    this.bootPreview();
    this.paintMissions();
  }

  start(): void {
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private bootPreview(): void {
    this.carrier = createCarrier(0);
    this.env = { wind: v3(), swellAmp: 0.4, swellPeriod: 11 };
    const ramp = rampWorld(this.carrier);
    this.ac = spawnAircraft(v3(ramp.x - 90, ramp.y + 18, ramp.z - 220), 0.2, 70, 1000);
  }

  private begin(mission: Mission): void {
    this.mission = mission;
    this.mode = "playing";
    this.elapsed = 0;
    this.acc = 0;
    this.wavedOff = false;
    this.boltered = false;
    this.grade = null;
    this.gsAccum = 0;
    this.lineAccum = 0;
    this.samples = 0;
    this.sinkAtTrap = 0;
    this.replay = [];
    this.callout = "Paddles contact";
    this.callTimer = 2.4;
    this.lastCall = "";
    this.carrier = createCarrier(0);
    this.env = {
      wind: { ...mission.wind },
      swellAmp: mission.swellAmp,
      swellPeriod: mission.swellPeriod,
    };
    const { yaw, fwd } = landingAxes(this.carrier);
    const ramp = rampWorld(this.carrier);
    const range = mission.startRange;
    const height = Math.tan(GLIDESLOPE) * range + 2;
    const pos = v3(ramp.x - fwd.x * range, ramp.y + height, ramp.z - fwd.z * range);
    const rel = 58;
    const fpa = -GLIDESLOPE;
    this.ac = spawnAircraft(pos, yaw, rel, mission.fuel);
    this.ac.velocity = {
      x: fwd.x * rel * Math.cos(fpa) + Math.sin(this.carrier.heading) * this.carrier.speed,
      y: rel * Math.sin(fpa),
      z: fwd.z * rel * Math.cos(fpa) + Math.cos(this.carrier.heading) * this.carrier.speed,
    };
    this.ac.pitch = AIRCRAFT.onSpeedAlpha + fpa;
    this.ac.airspeed = Math.hypot(this.ac.velocity.x, this.ac.velocity.y, this.ac.velocity.z);
    this.input.throttle = 0.62;
    this.input.gearDown = true;
    this.input.flapsDown = true;
    this.input.hookDown = true;
    this.input.speedbrake = false;
    this.world.applyTimeOfDay(mission.timeOfDay);
    this.show("menu", false);
    this.show("end", false);
    this.show("pause", false);
    this.show("hud", true);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    this.show("touch", coarse);
    document.getElementById("mission-chip")!.textContent = mission.name.toUpperCase();
    void this.audio.unlock();
    this.audio.beep(true);
    const { forward, up } = axes(this.ac.yaw, this.ac.pitch, this.ac.roll);
    this.chase.position.set(
      this.ac.position.x - forward.x * 22 + up.x * 6,
      this.ac.position.y + 8,
      this.ac.position.z - forward.z * 22 + up.z * 6,
    );
  }

  private tick(dt: number): void {
    this.input.poll();
    if (this.input.mutePressed) {
      const m = this.audio.toggleMute();
      document.getElementById("mute-btn")!.textContent = m ? "✕" : "♪";
    }
    if (this.mode === "menu") {
      this.acc += dt;
      while (this.acc >= DT) {
        this.carrier = stepCarrier(this.carrier, this.env, DT);
        this.acc -= DT;
      }
      this.ac.position.x = this.carrier.position.x - 80;
      this.ac.position.y = 28 + Math.sin(this.elapsed) * 2;
      this.ac.position.z = this.carrier.position.z - 160;
      this.elapsed += dt;
      this.syncRender(dt);
      this.camera.position.set(this.carrier.position.x + 90, 38, this.carrier.position.z - 70);
      this.camera.lookAt(this.carrier.position.x, 22, this.carrier.position.z);
      this.renderer.render(this.world.scene, this.camera);
      return;
    }

    if (this.input.pausePressed && this.mode === "playing") {
      this.mode = "paused";
      this.show("pause", true);
    } else if (this.input.pausePressed && this.mode === "paused") {
      this.mode = "playing";
      this.show("pause", false);
    }
    if (this.input.restartPressed) {
      this.begin(this.mission);
      return;
    }

    if (this.mode === "paused") {
      this.renderer.render(this.world.scene, this.camera);
      return;
    }

    this.acc += dt;
    while (this.acc >= DT) {
      if (this.mode === "playing") this.stepPlay(DT);
      else if (this.mode === "replay") this.stepReplay(DT);
      else if (this.mode === "ended") this.endDelay = Math.max(0, this.endDelay - DT);
      this.acc -= DT;
    }

    this.syncRender(dt);
    this.updateCamera(dt);
    this.renderer.render(this.world.scene, this.camera);
    if (this.mode === "playing") this.drawHud();
  }

  private stepPlay(dt: number): void {
    this.elapsed += dt;
    const prevC = { x: this.carrier.position.x, z: this.carrier.position.z };
    this.carrier = stepCarrier(this.carrier, this.env, dt);
    const ctrls = this.input.controls();
    if (this.boltered && ctrls.throttle < 0.92) {
      ctrls.throttle = Math.max(ctrls.throttle, 0.92);
      this.input.throttle = ctrls.throttle;
    }
    this.ac = stepAircraft(this.ac, ctrls, this.env, dt);
    if (this.ac.hooked) {
      this.ac.position.x += this.carrier.position.x - prevC.x;
      this.ac.position.z += this.carrier.position.z - prevC.z;
    }

    const local = worldToDeck(this.carrier, this.ac.position);
    const deckY = local.deckY;
    const gearH = this.ac.gearDown ? AIRCRAFT.gearHeight : 0.9;
    const over = local.along > 2 && local.along < CARRIER.landingLength + 80 && Math.abs(local.right) < 18;

    const crash = classifyCrash(this.ac, this.carrier);
    if (crash.crashed && crash.kind) {
      this.finish("crash", crash.kind);
      this.world.effects.explode(new THREE.Vector3(this.ac.position.x, this.ac.position.y, this.ac.position.z));
      this.audio.crash();
      return;
    }

    if (over && this.ac.position.y - gearH < deckY) {
      this.ac.position.y = deckY + gearH;
      if (this.ac.velocity.y < 0) {
        this.sinkAtTrap = -this.ac.velocity.y;
        this.ac.touchdownSmoke = 0.8;
        this.world.effects.burstSmoke(new THREE.Vector3(this.ac.position.x, deckY + 0.4, this.ac.position.z));
      }
      this.ac.velocity.y = Math.max(this.ac.velocity.y, 0);
      this.ac.onDeck = true;
    }

    if (!this.ac.hooked && this.ac.onDeck) {
      const trap = evaluateTrap(this.ac, this.carrier, { touchdown: true });
      if (trap.kind === "catch") {
        this.ac.hooked = true;
        this.ac.wire = trap.wire;
        this.ac.yaw = local.centerlineYaw;
        this.camShake = 1;
        this.audio.thunk();
        this.callout = `${trap.wire}-WIRE`;
        this.callTimer = 2;
      } else if (trap.kind === "bolter") {
        this.bolter(trap.reason);
      } else if (local.along > CARRIER.wires[0] - 5) {
        this.bolter("skipped");
      }
    } else if (!this.ac.hooked) {
      const trap = evaluateTrap(this.ac, this.carrier);
      if (trap.kind === "bolter" && trap.reason === "too-high") this.bolter("skipped");
    }

    if (this.ac.hooked && this.ac.airspeed < 3.5) {
      this.finish("catch");
      return;
    }

    if (local.along > 20 && local.along < 420) {
      this.gsAccum += Math.abs(glideslopeErrorDeg(this.ac, this.carrier));
      this.lineAccum += Math.abs(lineupError(this.ac, this.carrier));
      this.samples += 1;
    }

    if (!this.wavedOff && shouldWaveOff(this.ac, this.carrier)) {
      this.wavedOff = true;
      this.callout = "Wave off! Wave off!";
      this.callTimer = 3;
      this.audio.beep(false);
    }

    this.callTimer -= dt;
    if (this.callTimer <= 0) {
      const line = lsoCall(this.ac, this.carrier, this.wavedOff);
      if (line && line !== this.lastCall) {
        this.callout = line;
        this.lastCall = line;
        this.callTimer = 1.6;
        this.audio.callTone();
      } else {
        this.callout = "";
        this.callTimer = 0.4;
      }
    }

    if (this.wavedOff && (local.along > 180 || this.ac.position.y > deckY + 80)) {
      this.finish("wave-off");
      return;
    }
    if (this.boltered && local.along > 220 && this.ac.position.y > deckY + 40) {
      this.finish("bolter");
      return;
    }
    if (local.along < -2200 || this.ac.position.y > 900) {
      this.finish(this.boltered ? "bolter" : "wave-off");
    }

    this.pushSnap();
    this.audio.engine(this.ac.throttle, this.ac.airspeed);
  }

  private bolter(reason: string): void {
    if (this.ac.hooked) return;
    this.boltered = true;
    this.callout = "Bolter! Bolter! Full power!";
    this.callTimer = 2.5;
    this.input.throttle = 1;
    this.audio.beep(false);
    this.ac.onDeck = false;
    void reason;
  }

  private finish(kind: PassKind, crashKind?: string): void {
    if (this.mode === "ended" || this.mode === "replay") return;
    const gs = this.samples ? this.gsAccum / this.samples : 1;
    const line = this.samples ? this.lineAccum / this.samples : 3;
    this.grade = gradePass({
      kind,
      wire: this.ac.wire,
      gsErrorAbsAvg: gs,
      lineupAbsAvg: line,
      sinkFpm: mpsToFpm(this.sinkAtTrap || Math.max(0, -this.ac.velocity.y)),
      crashKind,
    });
    saveBest(this.mission.id, {
      grade: this.grade.grade,
      score: this.grade.score,
      wire: this.grade.wire,
    });
    if (kind === "catch") {
      this.mode = "replay";
      this.replayI = Math.max(0, this.replay.length - 240);
      this.callout = this.grade.remarks;
    } else {
      this.mode = "ended";
      this.showEnd();
    }
  }

  private stepReplay(dt: number): void {
    void dt;
    this.replayI += 1;
    if (this.replayI >= this.replay.length) {
      this.mode = "ended";
      this.showEnd();
    }
  }

  private pushSnap(): void {
    this.replay.push({
      px: this.ac.position.x,
      py: this.ac.position.y,
      pz: this.ac.position.z,
      yaw: this.ac.yaw,
      pitch: this.ac.pitch,
      roll: this.ac.roll,
      cx: this.carrier.position.x,
      cz: this.carrier.position.z,
      heave: this.carrier.heave,
      heading: this.carrier.heading,
      dpitch: this.carrier.deckPitch,
    });
    if (this.replay.length > 720) this.replay.shift();
  }

  private syncRender(dt: number): void {
    void dt;
    const snap = this.mode === "replay" ? this.replay[this.replayI] : null;
    const px = snap?.px ?? this.ac.position.x;
    const py = snap?.py ?? this.ac.position.y;
    const pz = snap?.pz ?? this.ac.position.z;
    const yaw = snap?.yaw ?? this.ac.yaw;
    const pitch = snap?.pitch ?? this.ac.pitch;
    const roll = snap?.roll ?? this.ac.roll;
    const cx = snap?.cx ?? this.carrier.position.x;
    const cz = snap?.cz ?? this.carrier.position.z;
    const heave = snap?.heave ?? this.carrier.heave;
    const heading = snap?.heading ?? this.carrier.heading;
    const dpitch = snap?.dpitch ?? this.carrier.deckPitch;
    this.world.sync(
      new THREE.Vector3(px, py, pz),
      new THREE.Euler(-pitch, yaw, -roll, "YXZ"),
      new THREE.Vector3(cx, 0, cz),
      heading,
      heave,
      dpitch,
      {
        throttle: this.ac.throttle,
        gearDown: this.ac.gearDown,
        hookDown: this.ac.hookDown,
        highAlpha: this.ac.alpha > 0.16,
        hooked: this.ac.hooked,
      },
      meatballOffset(this.ac, this.carrier),
      this.wavedOff,
      this.elapsed,
      this.mission.timeOfDay,
      0.7 + this.env.swellAmp * 0.25,
    );
    this.camShake = Math.max(0, this.camShake - dt * 1.8);
  }

  private updateCamera(dt: number): void {
    const { forward, up } = axes(this.ac.yaw, this.ac.pitch, this.ac.roll);
    const shake = this.camShake * 0.4;
    const mode = this.mode === "replay" ? "deck" : this.input.cam;
    if (mode === "cockpit") {
      const p = this.ac.position;
      this.camera.fov = 68;
      this.camera.position.set(
        p.x + forward.x * 2.4 + up.x * 0.7,
        p.y + forward.y * 2.4 + up.y * 0.7,
        p.z + forward.z * 2.4 + up.z * 0.7,
      );
      this.camera.lookAt(p.x + forward.x * 40, p.y + forward.y * 40 + 0.2, p.z + forward.z * 40);
    } else if (mode === "deck") {
      const iflols = this.world.carrier.localToWorld(new THREE.Vector3(-28, 26, -55));
      this.camera.fov = 42;
      this.camera.position.copy(iflols);
      this.camera.lookAt(this.world.jet.position);
    } else {
      this.camera.fov = 62;
      const desired = new THREE.Vector3(
        this.ac.position.x - forward.x * 22 + up.x * 6,
        this.ac.position.y - forward.y * 22 + up.y * 6 + 3,
        this.ac.position.z - forward.z * 22 + up.z * 6,
      );
      this.chase.position.lerp(desired, 1 - Math.pow(0.001, dt));
      this.camera.position.copy(this.chase.position);
      this.camera.lookAt(
        this.ac.position.x + forward.x * 12,
        this.ac.position.y + 1.5,
        this.ac.position.z + forward.z * 12,
      );
    }
    this.camera.position.x += (Math.random() - 0.5) * shake;
    this.camera.position.y += (Math.random() - 0.5) * shake;
    this.camera.updateProjectionMatrix();
  }

  private drawHud(): void {
    const ias = mpsToKt(this.ac.airspeed);
    const alt = mToFt(this.ac.position.y);
    const vsi = mpsToFpm(this.ac.velocity.y);
    setText("hud-ias", ias.toFixed(0));
    setText("hud-alt", alt.toFixed(0));
    setText("hud-vsi", vsi.toFixed(0));
    setText("hud-hdg", ((deg(this.ac.yaw) + 360) % 360).toFixed(0).padStart(3, "0"));
    setText("hud-aoa", deg(this.ac.alpha).toFixed(1));
    setText("hud-fuel", this.ac.fuel.toFixed(0));
    setText("callout", this.callout);
    const ball = document.getElementById("hud-ball")!;
    const off = meatballOffset(this.ac, this.carrier);
    ball.style.top = `${40 - off * 32}px`;
    const aoa = document.getElementById("aoa")!;
    const onSpeed = AIRCRAFT.onSpeedAlpha;
    aoa.className = "aoa" + (this.ac.alpha > onSpeed + 0.03 ? " slow" : this.ac.alpha < onSpeed - 0.03 ? " fast" : "");
    const line = lineupError(this.ac, this.carrier);
    setText("hud-lineup", line > 2 ? "→ RIGHT" : line < -2 ? "← LEFT" : "ON CENTER");
    toggle("g-gear", this.ac.gearDown);
    toggle("g-flap", this.ac.flapsDown);
    toggle("g-hook", this.ac.hookDown);
    toggle("g-brk", this.ac.speedbrake);
    const fill = document.getElementById("throttle-fill")!;
    fill.style.height = `${this.ac.throttle * 100}%`;
    fill.style.background =
      this.ac.throttle > 0.86 ? "linear-gradient(#ff4d18, #ffb347)" : "linear-gradient(#ff7a2a, #7cff8a)";
  }

  private showEnd(): void {
    this.show("hud", false);
    this.show("end", true);
    this.show("touch", false);
    const g = this.grade;
    if (!g) return;
    setText("end-grade", g.grade);
    setText("end-title", g.wire ? `${g.wire}-WIRE` : g.grade.toUpperCase());
    setText("end-remarks", g.remarks);
    setText("end-score", String(g.score));
    const ul = document.getElementById("end-break")!;
    ul.innerHTML = g.breakdown.map((b) => `<li>${b.label} · ${b.points}</li>`).join("");
  }

  private paintMissions(): void {
    const root = document.getElementById("missions")!;
    const bests = loadBests();
    root.innerHTML = "";
    MISSIONS.forEach((m) => {
      const b = bests[m.id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = `<span><strong>${m.name}</strong><br/><small>${m.blurb}</small></span><span class="best">${
        b ? `${b.grade}${b.wire ? " " + b.wire : ""} · ${b.score}` : "— NEW"
      }</span>`;
      btn.addEventListener("click", () => this.begin(m));
      root.appendChild(btn);
    });
  }

  private bindUi(): void {
    document.getElementById("mute-btn")!.addEventListener("click", () => {
      const m = this.audio.toggleMute();
      document.getElementById("mute-btn")!.textContent = m ? "✕" : "♪";
      void this.audio.unlock();
    });
    document.getElementById("pause")!.addEventListener("click", (e) => {
      const act = (e.target as HTMLElement).dataset.act;
      if (act === "resume") {
        this.mode = "playing";
        this.show("pause", false);
      }
      if (act === "menu") this.toMenu();
    });
    document.getElementById("end")!.addEventListener("click", (e) => {
      const act = (e.target as HTMLElement).dataset.act;
      if (act === "retry") this.begin(this.mission);
      if (act === "next") {
        const i = MISSIONS.findIndex((m) => m.id === this.mission.id);
        this.begin(MISSIONS[(i + 1) % MISSIONS.length]);
      }
      if (act === "menu") this.toMenu();
    });
  }

  private toMenu(): void {
    this.mode = "menu";
    this.show("end", false);
    this.show("pause", false);
    this.show("hud", false);
    this.show("touch", false);
    this.show("menu", true);
    this.paintMissions();
    this.bootPreview();
    this.world.applyTimeOfDay("day");
  }

  private show(id: string, on: boolean): void {
    document.getElementById(id)?.classList.toggle("hidden", !on);
  }

  private onResize = (): void => {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  };
}

function setText(id: string, v: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = v;
}

function toggle(id: string, on: boolean): void {
  document.getElementById(id)?.classList.toggle("on", on);
}

