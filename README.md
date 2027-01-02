# Aditi Singare, portfolio

A flight through a galaxy. You start outside it, dive in and travel to six places. At each one stardust gathers into a project's own small 3D film: scroll to a beat and it plays by itself, with a few words as captions. Once in each film the visitor takes part (pushes a boulder, hunts a bug); scrolling on plays it for them. Then it scatters as you fly on. At the centre is a black hole, and you fall in.

```
npm install
npm run dev      # try it while you edit
npm test         # quick checks
npm run build    # makes dist/, ready for any static host (Netlify, Vercel, GitHub Pages)
```

## Changing what it says

Everything written on the site is in `src/content.ts`: your intro, links and projects.

- **Add a project:** copy a block in `projects`, paste it, change the words. The first six are stops on the way down, in the same order as the objects in `src/scene/relics.ts`. The rest show up in the list near the end.
- **Leave something out:** delete the line. Empty lines and links do not appear.
- **Résumé:** put `resume.pdf` in `public/` and write `resume: 'resume.pdf'`.

## How it works

- `src/scene/shaders.ts` bends light around the hole. The slow part (following each ray) only runs again when the view or the disc moves. Colouring those results is cheap and runs every frame.
- `src/scene/gravity.ts` runs the shaders. `world.ts` holds the route down and the screen-to-world maths. `relics.ts` holds the six project films (objects, camera shots and light, what moves in each beat, and the visitor's part) and `stage.ts` stages them. `bridges.ts` holds what flies from each film to the next: the truck on its road, the server lights, the bug, the code, the sand and the little light. `galaxy.ts` makes the stars, gas and the six places.
- `src/descent.ts` turns the scroll position into a place on the route.
- Slow devices draw fewer pixels. Without WebGL, a still picture stands in and every link still works. With motion off nothing flies and every line of text is shown at once.
- `tools/` holds the Python scripts behind the sky and disc pictures (`neb.py`, then `bake.py`).

Fonts: Redaction and Schibsted Grotesk, both under the SIL Open Font License.
