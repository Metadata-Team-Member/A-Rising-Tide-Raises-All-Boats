# A Rising Tide Raises All Boats

A one-minute storyboard. Press play and watch.

The harbour stands for any shared system: a community, an organisation, a service, an ecosystem, or a workplace. The boats are the participants. They do not start from the same place.

The story has two halves:

1. **Without group support.** Conditions improve and the tide rises. Boats already in open water rise with it. Boats held by an anchor, shallow water, a closed channel, or a damaged dock do not rise as far.
2. **With group support.** The tide does not get higher. People clear what was holding the others back, and those boats rise on the same tide.

The lesson: a rising tide raises the boats that are free to move. Group support is what raises the rest.

Nothing on the page is a forecast, a statistic, or a model of a particular place.

## Watch it

[Open the storyboard](https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/)

Press **Play**. The chapters run on their own. You can pause, restart, or jump to a chapter. Space plays and pauses. Arrow keys move between chapters.

## What the picture means

| What you see | What it means |
| --- | --- |
| The tide | The overall conditions of a shared system |
| The boats | The participants in that system |
| The harbour | The environment they share |
| Boats that rise on their own | Participants who can already use an improvement |
| Boats that stay lower | Participants held back by something local |
| Barriers clearing | Group support. Not a bigger tide — help removing what was in the way |

## Run it locally

No build step. From this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`. You can also open `index.html` directly.

## Publish with GitHub Pages

This repository is published from the `main` branch, root folder.

1. Push to `main`.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and the `/ (root)` folder, then save.
5. The site is at `https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/`.

## Project structure

```
index.html       Storyboard page and harbour picture
css/styles.css   Layout, colour, and motion
js/story.js      Play, pause, chapters, and the tide
favicon.svg      Tab icon
README.md        This file
```

## Accessibility

- The story starts paused, so nothing moves until Play.
- Play and chapter buttons are real buttons. The progress indicator exposes its value.
- Chapter changes are announced in a polite live region.
- Visible focus styles. Touch targets are at least 44px.
- `prefers-reduced-motion` stops bobbing, wave scroll, and animated transitions. The chapters and the tide still change, so the lesson can be followed without motion.

## Licence

Use and adapt the storyboard freely for explanation and teaching. Do not present it as measured data.
