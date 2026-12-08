# A Rising Tide Raises All Boats

A short story you watch, not a dashboard.

Five groups share one table, but walls keep them siloed. The same jug of resources is poured into each container. Where nothing blocks access, the boat rises. A **leak** drains one away into a tray, a **narrow neck** lets only a trickle through, and a **cover** turns the pour away.

Then the boats signal each other and agree. Divers swim down to patch the leak and take the walls down. Jetpacks lift the narrow neck and the cover away. The water flows together until everyone is on one level. The same resources come around again, and this time every boat rises together.

A rising tide raises all boats when the blockers are cleared first. Then what is added reaches everyone at the same time.

Choose **Just pour more** to watch the other ending: twice the resources, no blockers cleared, and three boats are still behind.

Nothing on the page is a forecast or a statistic.

## Watch it

[Open the story](https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/)

Press **Play**, drag the progress slider, or pick a chapter.

| Key | What it does |
| --- | --- |
| Space or K | Play and pause (Space on a focused button presses that button) |
| ← → | Move 4 seconds, even after you click Play |
| [ ] or Page Up / Page Down | Previous / next chapter |
| Home / End | Start / end |

## Run it locally

No install is needed to watch it. `js/app.js` is a single prebuilt script with three.js and the models inside it, so it works offline, from a locked-down PC, and straight from `index.html` on disk.

```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

Add `?t=25` to open at 25 seconds, `?mode=more` for the other ending, `?svg` to force the flat version, and `?play` to start playing.

## Develop

```bash
npm install          # three.js and esbuild (dev only)
npm run build        # src/ -> js/app.js (commit the result; Pages has no build step)
npm test             # timeline, volume and key-handling tests (node --test)
npm run models       # rebuild assets/models/*.glb with Blender 4.5 (see below)
```

## How it is built

- **One timeline.** `src/timeline.js` turns a time in milliseconds into the whole scene: water levels, the jug, what the stream hits, the blockers, the crew and the captions. It keeps no state, so seeking, scrubbing and replaying always land on the same frame, and both renderers draw from it.
- **3D renderer.** `src/three-scene.js` uses three.js (bundled, no CDN). Models are soft-toon: each Blender colour becomes a `MeshToonMaterial` with a thin dark outline. The water is a shader with waves, a depth gradient, caustics, a foam line, ripples where the stream lands, bubbles, and a slosh when the walls drop. Boats bob and lean and carry a dark waterline.
- **Flat fallback.** If WebGL is not available, `src/svg-scene.js` draws the original flat storyboard from the same timeline.
- **Labels are HTML**, placed over the 3D scene, so they stay sharp and readable at any size.

### The models

`tools/blender/build_models.py` builds every model from code and exports one GLB each into `assets/models/` (about 0.5 MB in total, roughly 15k triangles). `tools/blender/models.blend` is the saved result.

```bash
/opt/blender/blender -b --factory-startup --python tools/blender/build_models.py -- --sheet models-sheet.png
```

| Model | Notes |
| --- | --- |
| `jug.glb` | Ceramic pitcher with spout, handle and a teal band. Pivot at the spout tip; the `Pour` clip tilts it 82°. |
| `tank.glb` | One long glass tank with a rim, corner posts, level ticks and divider slots. |
| `divider.glb` | A stone wall built from 21 irregular `Chunk_r_c` pieces over a dark `WallCore`, with a `Cap`. Cracks open between the chunks as the divers chip, then the chunks tumble into low rubble on the tank floor. |
| `leak.glb` | A white spider `Crack` in the front glass (bright lines over dark shadow lines) and the round, riveted `Seal` that the diver presses on from the left; the crack closes as the seal goes on. |
| `neck.glb` | An amber plate with dark chevrons and an hourglass funnel. |
| `lid.glb` | A light lid with a dark crosshatch grid and a handle. |
| `tray.glb` | Catches what drains through the leak. |
| `diver.glb` | Orange wetsuit, mask, air tank, fins (`Fins`) and a hammer (`Arm`). |
| `jetpack.glb` | White suit, visor, twin-canister jetpack and a flame (`Flame`). |
| `boat_*.glb` | One per group, each with its own silhouette and emblem: Individuals (dinghy, one dot), Families (cabin yacht, a house), Teams (catamaran, three dots), Communities (ferry, a ring of dots), Services (tug, a plus). |
| `table.glb` | Wooden table. |

## Accessibility

- Colour is never the only cue. Each blocker has its own shape and pattern (a white spider crack in the glass, an hourglass neck, a grid cover), and the captions and the screen-reader description say which blocker is there and whether it has been cleared. The floating blocker labels ("Narrow neck", "Cover", "Leak"/"Repaired", "Lost through the leak") were removed because they got in the way. Each boat has its own silhouette and emblem, repeated next to its group's name.
- The story starts paused. Play, Restart and the chapter chips are real buttons; the current chapter is marked with `aria-current`, a filled chip and an underline.
- The progress bar is a native slider you can click, drag or use from the keyboard, and it announces the chapter and time.
- The message is carried by the captions, not by extra things on the scene. Three moments get one short bold line above the caption ("Same resources. Unequal access." at The gap, "Clear the blockers first, then every boat rises." at the Lesson, and "More resources do not fix blocked access." at Still behind). At the end of each story a quiet button offers the other ending. Boats are drawn a little larger so the rise is easy to see.
- The caption is announced as it changes, and a text description of the scene (levels, walls and each blocker's state) updates with it.
- Visible focus, touch targets of 40–44 px, and a mobile layout with a taller scene and readable labels.
- `prefers-reduced-motion` calms the waves, bobbing and splashes and turns the fades off. The story still plays.
- The animation loop stops when the story is paused or finished.

## Project structure

```
index.html                 The page
css/styles.css             Layout and the flat version's animations
js/app.js                  Built bundle (do not edit; run npm run build)
src/timeline.js            The story as a pure function of time
src/player.js              Playback state and keyboard rules
src/three-scene.js         three.js renderer
src/svg-scene.js           Flat SVG fallback
src/models.js, icons.js    Inlined models and label icons
src/main.js                Page wiring
assets/models/*.glb        Blender exports
tools/blender/             Model builder script and .blend
tools/build.mjs            esbuild bundle step
tests/                     node --test suites
```
