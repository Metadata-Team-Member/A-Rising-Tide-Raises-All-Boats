# A Rising Tide Raises All Boats

A short story you watch, not a dashboard.

Five groups share an environment, but they are siloed. The same resources are added to each one. Where nothing blocks access, the boat rises. A leak, a narrow opening and a cover keep the others low.

Then the boats signal each other, the way a conversation moves as rings, and they agree. Divers swim down to patch the leak. Others take the walls down. Jetpacks lift the cover and the narrow opening. The two higher levels share their resources out until everyone is even. The same resources come around again, and this time every boat rises together.

A rising tide raises all boats when the blockers are cleared first. Then what is added reaches everyone at the same time.

Nothing on the page is a forecast or a statistic.

## Watch it

[Open the story](https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/)

Press **Play**. Space pauses. The arrow keys move a few seconds forward or back.

## Run it locally

No build step. From this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Publish with GitHub Pages

Published from the `main` branch, root folder, at `https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/`.

## Project structure

```
index.html       The page
css/styles.css   Layout, in the same dark navy and teal as ED Flow and Outpatient Flow
js/story.js      Playback, the pour, and the walls coming down
favicon.svg      Tab icon
README.md        This file
```

## Accessibility

- The story starts paused.
- Play and restart are real buttons. Progress exposes its value.
- The caption is announced as it changes.
- Visible focus. Touch targets are at least 44px.
- `prefers-reduced-motion` turns the fades off. The story still plays.
