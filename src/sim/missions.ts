import { v3 } from "../math";
import { AIRCRAFT } from "./constants";
import type { Mission } from "./types";

export const MISSIONS: Mission[] = [
  {
    id: "calm-day",
    name: "Calm Day Trap",
    blurb: "Blue sky, glass deck. Fly the ball, catch a 3-wire.",
    timeOfDay: "day",
    wind: v3(0, 0, 0),
    swellAmp: 0.35,
    swellPeriod: 11,
    fuel: AIRCRAFT.maxFuel,
    startRange: 1450,
  },
  {
    id: "crosswind",
    name: "Crosswind",
    blurb: "Starboard wind trying to shove you off the centerline.",
    timeOfDay: "day",
    wind: v3(8.2, 0, 1.2),
    swellAmp: 0.8,
    swellPeriod: 9.5,
    fuel: AIRCRAFT.maxFuel,
    startRange: 1500,
  },
  {
    id: "rough-seas",
    name: "Rough Seas",
    blurb: "The deck is pitching. Time the wires, don't chase the ramp.",
    timeOfDay: "dusk",
    wind: v3(3, 0, -2),
    swellAmp: 3.6,
    swellPeriod: 8.2,
    fuel: AIRCRAFT.maxFuel * 0.85,
    startRange: 1550,
  },
  {
    id: "night-trap",
    name: "Night Trap",
    blurb: "Black sea, black sky. Trust the meatball.",
    timeOfDay: "night",
    wind: v3(-2.5, 0, 0),
    swellAmp: 1.4,
    swellPeriod: 10,
    fuel: AIRCRAFT.maxFuel * 0.75,
    startRange: 1400,
  },
  {
    id: "bingo",
    name: "Low-Fuel Emergency",
    blurb: "You're light and thirsty. One look, then the tanker is a rumor.",
    timeOfDay: "dusk",
    wind: v3(5, 0, -3),
    swellAmp: 2.2,
    swellPeriod: 9,
    fuel: 240,
    startRange: 1250,
  },
];

export const STORAGE_KEY = "carrier-trap-best";

export interface BestEntry {
  grade: string;
  score: number;
  wire: number;
}

export function loadBests(): Record<string, BestEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BestEntry>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBest(missionId: string, entry: BestEntry): void {
  const all = loadBests();
  const prev = all[missionId];
  if (!prev || entry.score > prev.score) {
    all[missionId] = entry;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }
}
