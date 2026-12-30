# Aditi Singare, portfolio

A giant guitar neck that runs into a black hole. Six strings, six projects, one character who talks.

```
npm install
npm run dev      # try it while you edit
npm test         # quick checks
npm run build    # makes dist/, ready for any static host (Netlify, Vercel, GitHub Pages)
```

## Changing what it says

Everything written on the site is in `src/content.ts`: your intro, links, projects and what the character says.

- **Add a project:** copy a block in `projects`, paste it, change the words. The first six get a guitar string each. The rest show up in the project list.
- **Leave something out:** delete the line. Empty rows and buttons do not appear.
- **Résumé:** put `resume.pdf` in `public/` and write `resume: 'resume.pdf'`.

## How it works

- `src/scene/shaders.ts` bends light around the hole. The slow part (following each ray) only runs again when the view or the disc moves. Colouring those results is cheap and runs every frame.
- `src/scene/gravity.ts` runs the shaders, `character.ts` moves the character, `world.ts` holds the measurements and screen-to-world maths.
- `src/sound.ts` makes the string sounds from scratch. Nothing plays until someone turns sound on.
- Slow devices draw fewer pixels. Without WebGL, a still picture stands in and every link still works. "Reduce motion" is respected.
- `tools/` holds the Python and Blender scripts behind the character (`rig.py`) and the sky, disc and wood pictures (`neb.py`, then `bake.py`).

Fonts: Redaction, Schibsted Grotesk and Commit Mono, all under the SIL Open Font License.
