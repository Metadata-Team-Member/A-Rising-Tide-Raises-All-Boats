# A Rising Tide Raises All Boats

A short story you watch, not a dashboard.

Five groups sit at one table. Each has its own container, and a boat in it. The same resources are poured into every container. Open containers fill. A leak, a narrow neck and a cover leave the others low, because nothing can cross the walls.

Then the containers are joined. The walls between them come down. The jug does not get bigger. The resources already on the table move across, and every boat rises to one shared level.

That is the root of the idea. A rising tide raises all boats when what is added can reach every boat. Joining the containers is what makes that possible.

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
