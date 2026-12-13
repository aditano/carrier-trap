# Carrier Trap

A browser-based 3D carrier landing game. Fly a twin-tail fighter down a 3.5° glideslope, keep the meatball centered, and catch a wire on a moving Nimitz-style carrier.

**Play:** [https://aditano.github.io/carrier-trap/](https://aditano.github.io/carrier-trap/)

![Carrier Trap approach with HUD](public/screenshot.png)

Original vibe, original assets. No licensed names, logos, music, or ripped models — the jet, deck, ocean, and audio are all procedural.

## Fly the ball

Hook and gear must be down to trap. Stay on centerline, on speed (~8° AoA), and on the optical landing system. An **OK 3-wire** is the grade you want. Skip the wires and you **bolter** — full power, take it around. Drop below the glide too close in and paddles will **wave you off**. Eat the ramp, the island, the water, or the deck too hard and it is a crash.

## Missions

1. **Calm Day Trap** — glass deck, blue water  
2. **Crosswind** — starboard wind shoving you off lineup  
3. **Rough Seas** — deck pitch and heave  
4. **Night Trap** — black water, trust the ball  
5. **Low-Fuel Emergency** — one look, then you are a glider  

Best grades are saved in `localStorage`.

## Controls

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Throttle | `W` / `S` or `Shift` / `Ctrl` | RT / LT or right stick Y | Right slider |
| Pitch / roll | Arrow keys | Left stick | Left stick |
| Rudder | `Q` / `E` | Right stick X | — |
| Gear / hook / flaps / speedbrake | `G` `H` `F` `B` | Face / shoulder | Deck buttons |
| Camera | `C` | — | `C` |
| Pause / restart / mute | `P` `R` `M` | Start | — |

Cameras: chase, cockpit HUD, and a deck / LSO view (also used for trap replay).

## Stack

Vite + TypeScript + Three.js, fully client-side. Physics runs on a fixed 60 Hz step, decoupled from rendering.

```bash
npm install
npm test
npm run dev
```

Production build (`vite.config.ts` sets `base: '/carrier-trap/'` for GitHub Pages):

```bash
npm run build
npm run preview
```

CI runs tests and the production build on every pull request and push. Pushes to `main` deploy `dist/` to GitHub Pages.

## License

Code in this repository is provided for the Carrier Trap project. Bring your own courage on short final.
