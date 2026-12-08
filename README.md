# A Rising Tide Raises All Boats

A one-minute storyboard. Press play and watch.

Five groups sit at one table. Each has a container, and a small boat in it. A jug goes around and adds the same resources to every container.

- Open containers fill. Those boats rise.
- A leak, a narrow neck and a cover mean three containers stay low, even though they were served the same.
- Then one shared improvement joins the containers. The jug does not get bigger. The resources already on the table reach every boat, and the levels come together.

The lesson: separate improvements leave gaps. A shared improvement lets the same resources raise every boat.

Nothing on the page is a forecast or a statistic.

## Watch it

[Open the storyboard](https://metadata-team-member.github.io/A-Rising-Tide-Raises-All-Boats/)

Press **Play**. Space pauses. Arrow keys move between chapters.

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
index.html       Storyboard page
css/styles.css   Layout and the ED Flow / Outpatient Flow colour theme
js/story.js      Play, pause, chapters, the jug and the containers
favicon.svg      Tab icon
README.md        This file
```

## Accessibility

- The story starts paused.
- Play and chapter controls are real buttons. Progress exposes its value.
- Chapter changes are announced in a polite live region.
- Visible focus. Touch targets are at least 44px.
- `prefers-reduced-motion` removes transitions. The chapters still advance when you press play.
