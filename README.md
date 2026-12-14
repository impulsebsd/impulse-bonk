# Impulse Bonk

Impulse Bonk is a kinetic 3D horde survivor. Carve downhill, bunny-hop to keep your speed, and fill the Impulse meter — at full charge, the next close contact releases a shockwave. Twenty-one fighters, a deep draft of weapons, tomes, and items, and three realms plus a final arena, all in the browser.

Progress, settings, and an in-progress run are saved on this device. Touch, keyboard, mouse, and gamepad are all supported.

Based on [krunked-fpv/krunked-bonk](https://github.com/krunked-fpv/krunked-bonk).

## Play

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run smoke
```

`npm run build` writes a static bundle to `dist/` with a relative base, so it can be hosted at `https://impulsebsd.github.io/impulse-bonk/`.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Left stick |
| Look | Mouse | Right side drag |
| Jump | Space | Jump |
| Slide | Shift | Slide |
| Interact | E | Interact |
| Pause | Esc | Pause |

Speed fills Impulse. Slides and bunny-hops fill it faster. The burst only fires when an enemy is in reach.
