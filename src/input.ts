import { clamp } from "./math";
import type { Controls } from "./sim/types";

export type CamMode = "chase" | "cockpit" | "deck";

export class Input {
  pitch = 0;
  roll = 0;
  yaw = 0;
  throttle = 0.62;
  gearDown = true;
  flapsDown = true;
  hookDown = true;
  speedbrake = false;
  cam: CamMode = "chase";
  pausePressed = false;
  restartPressed = false;
  mutePressed = false;
  startPressed = false;

  private keys = new Set<string>();
  private stick = { x: 0, y: 0, active: false };
  private throttleTouch: number | null = null;
  private disposed = false;

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }

  controls(): Controls {
    return {
      pitch: clamp(this.pitch, -1, 1),
      roll: clamp(this.roll, -1, 1),
      yaw: clamp(this.yaw, -1, 1),
      throttle: clamp(this.throttle, 0, 1),
      gearDown: this.gearDown,
      flapsDown: this.flapsDown,
      hookDown: this.hookDown,
      speedbrake: this.speedbrake,
    };
  }

  poll(): void {
    this.pausePressed = false;
    this.restartPressed = false;
    this.mutePressed = false;
    this.startPressed = false;

    let pitch = 0;
    let roll = 0;
    let yaw = 0;
    if (this.keys.has("arrowup") || this.keys.has("keyi")) pitch += 1;
    if (this.keys.has("arrowdown") || this.keys.has("keyk")) pitch -= 1;
    if (this.keys.has("arrowleft") || this.keys.has("keyj")) roll -= 1;
    if (this.keys.has("arrowright") || this.keys.has("keyl")) roll += 1;
    if (this.keys.has("keyq")) yaw -= 1;
    if (this.keys.has("keye")) yaw += 1;

    if (this.keys.has("keyw") || this.keys.has("shiftleft") || this.keys.has("shiftright")) {
      this.throttle = clamp(this.throttle + 0.012, 0, 1);
    }
    if (this.keys.has("keys") || this.keys.has("controlleft") || this.keys.has("controlright")) {
      this.throttle = clamp(this.throttle - 0.012, 0, 1);
    }

    if (this.stick.active) {
      roll += this.stick.x;
      pitch += -this.stick.y;
    }

    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      roll += dead(pad.axes[0] ?? 0);
      pitch += dead(-(pad.axes[1] ?? 0));
      yaw += dead(pad.axes[2] ?? 0);
      const tAxis = pad.axes[3];
      if (tAxis !== undefined && Math.abs(tAxis) > 0.05) {
        this.throttle = clamp((1 - tAxis) * 0.5, 0, 1);
      }
      if (pad.buttons[6]?.pressed) this.throttle = clamp(this.throttle - 0.02, 0, 1);
      if (pad.buttons[7]?.pressed) this.throttle = clamp(this.throttle + 0.02, 0, 1);
      if (pad.buttons[0]?.pressed) this.hookDown = true;
      if (pad.buttons[1]?.pressed) this.flapsDown = true;
      if (pad.buttons[2]?.pressed) this.gearDown = true;
      if (pad.buttons[5]?.pressed) this.speedbrake = true;
      if (pad.buttons[4]?.pressed) this.speedbrake = false;
      if (pad.buttons[9]?.pressed) this.pausePressed = true;
    }

    this.pitch = clamp(pitch, -1, 1);
    this.roll = clamp(roll, -1, 1);
    this.yaw = clamp(yaw, -1, 1);
  }

  bindTouch(root: HTMLElement): void {
    const stick = root.querySelector(".stick") as HTMLElement | null;
    const knob = root.querySelector(".stick-knob") as HTMLElement | null;
    const thr = root.querySelector(".thr-slider") as HTMLElement | null;
    if (!stick || !knob || !thr) return;

    const setStick = (clientX: number, clientY: number) => {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = (clientX - cx) / (r.width / 2);
      const dy = (clientY - cy) / (r.height / 2);
      this.stick.x = clamp(dx, -1, 1);
      this.stick.y = clamp(dy, -1, 1);
      this.stick.active = true;
      knob.style.transform = `translate(${this.stick.x * 28}px, ${this.stick.y * 28}px)`;
    };
    const endStick = () => {
      this.stick.x = 0;
      this.stick.y = 0;
      this.stick.active = false;
      knob.style.transform = "translate(0,0)";
    };

    stick.addEventListener("pointerdown", (e) => {
      stick.setPointerCapture(e.pointerId);
      setStick(e.clientX, e.clientY);
    });
    stick.addEventListener("pointermove", (e) => {
      if (!this.stick.active) return;
      setStick(e.clientX, e.clientY);
    });
    stick.addEventListener("pointerup", endStick);
    stick.addEventListener("pointercancel", endStick);

    const setThr = (clientY: number) => {
      const r = thr.getBoundingClientRect();
      const t = clamp(1 - (clientY - r.top) / r.height, 0, 1);
      this.throttle = t;
      this.throttleTouch = t;
      const fill = thr.querySelector(".thr-fill") as HTMLElement | null;
      if (fill) fill.style.height = `${t * 100}%`;
    };
    thr.addEventListener("pointerdown", (e) => {
      thr.setPointerCapture(e.pointerId);
      setThr(e.clientY);
    });
    thr.addEventListener("pointermove", (e) => {
      if (this.throttleTouch === null && !e.buttons) return;
      setThr(e.clientY);
    });
    thr.addEventListener("pointerup", () => {
      this.throttleTouch = null;
    });

    root.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = (btn as HTMLElement).dataset.toggle;
        if (k === "gear") this.gearDown = !this.gearDown;
        if (k === "hook") this.hookDown = !this.hookDown;
        if (k === "flaps") this.flapsDown = !this.flapsDown;
        if (k === "brake") this.speedbrake = !this.speedbrake;
        if (k === "cam") this.cycleCam();
      });
    });
  }

  cycleCam(): void {
    this.cam = this.cam === "chase" ? "cockpit" : this.cam === "cockpit" ? "deck" : "chase";
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.code.toLowerCase();
    this.keys.add(k);
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "space"].includes(k)) {
      e.preventDefault();
    }
    if (k === "keyg") this.gearDown = !this.gearDown;
    if (k === "keyh") this.hookDown = !this.hookDown;
    if (k === "keyf") this.flapsDown = !this.flapsDown;
    if (k === "keyb") this.speedbrake = !this.speedbrake;
    if (k === "keyc") this.cycleCam();
    if (k === "keyr") this.restartPressed = true;
    if (k === "keyp") this.pausePressed = true;
    if (k === "keym") this.mutePressed = true;
    if (k === "enter" || k === "space") this.startPressed = true;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code.toLowerCase());
  };

  private onBlur = () => {
    this.keys.clear();
  };
}

function dead(v: number, z = 0.08): number {
  return Math.abs(v) < z ? 0 : (v - Math.sign(v) * z) / (1 - z);
}
