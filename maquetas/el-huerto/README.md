# The garden, a prototype

A playable sketch about `track`: you dig holes, plant where you want, pull plants out and tie each one to something. It is
not part of the game or of the published site, and it is in Spanish and in grey on purpose.

It is here to find out if learning Angular with your hands is fun, and if the next day you can still say why it broke.

CI does not build or test it: an Angular upgrade could break it without anyone noticing.

## Play it

Run `npm install` once in the root of the repository: it uses those packages. Then, in this folder:

```bash
npm run build
npm run servir            # http://localhost:4390
npm run servir -- --red   # also for a phone in your network
```

| Page          | What it is                                                                   |
| ------------- | ---------------------------------------------------------------------------- |
| `/`           | The garden on an island: dig, plant, pull, turn the island and move the moon |
| `/dibujos`    | The drawings on the wall, the same idea in another place, for the next day   |
| `/2d`         | The first garden, flat and in a row                                          |
| `/2d/dibujos` | The first wall, flat                                                         |

`npm test` runs the unit tests. If they do not find a browser, point `CHROME_BIN` to one.
`node probar.mjs <steps.mjs> cel` plays it in a browser without a window, with your own steps.

## How it works

- **Angular answers.** Each knot is a compiled component (`src/app/motor/*.versiones.ts`), and the code on the screen is its
  template. `motor.ts` runs them in a second app that nobody sees and writes down what is left after each thing that happens.
  `juego/componer.ts` only draws the way from one of those pictures to the next.
- **The place belongs to the seed, not to the row.** You choose the hole, and Angular decides which plant ends up in it.
- **It is a flat canvas with depth**, without WebGL or a 3D library. `juego/isla/camara.ts` turns a place of the ground into a point of the screen. While
  nothing moves, nothing is drawn.
- **What you play is saved in `partidas/`**, only in the computer that serves the page, and git ignores it.
