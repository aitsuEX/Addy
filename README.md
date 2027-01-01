# Aditi Singare, portfolio

A giant guitar neck that runs into a black hole. Scroll to travel down it: six projects, each with its own 3D object, one thing revealed at a time, then you fall in.

```
npm install
npm run dev      # try it while you edit
npm test         # quick checks
npm run build    # makes dist/, ready for any static host (Netlify, Vercel, GitHub Pages)
```

## Changing what it says

Everything written on the site is in `src/content.ts`: your intro, links and projects.

- **Add a project:** copy a block in `projects`, paste it, change the words. The first six are stops on the way down, in the same order as the objects in `src/scene/relics.ts`. The rest show up in the list near the end.
- **Leave something out:** delete the line. Empty rows and buttons do not appear.
- **Résumé:** put `resume.pdf` in `public/` and write `resume: 'resume.pdf'`.

## How it works

- `src/scene/shaders.ts` bends light around the hole. The slow part (following each ray) only runs again when the view or the disc moves. Colouring those results is cheap and runs every frame.
- `src/scene/gravity.ts` runs the shaders. `world.ts` holds the route down and the screen-to-world maths. `relics.ts` builds the project objects and `stage.ts` hangs them on the route.
- `src/descent.ts` turns the scroll position into a place on the route.
- `src/sound.ts` makes the string sounds from scratch. Nothing plays until someone turns sound on.
- Slow devices draw fewer pixels. Without WebGL, a still picture stands in and every link still works. With motion off nothing flies and every row of text is shown at once.
- `tools/` holds the Python scripts behind the sky, disc and wood pictures (`neb.py`, then `bake.py`).

Fonts: Redaction, Schibsted Grotesk and Commit Mono, all under the SIL Open Font License.
