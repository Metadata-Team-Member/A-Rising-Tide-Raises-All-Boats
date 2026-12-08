# A Rising Tide Raises All Boats

A rising tide raises all boats. When the conditions of a shared system improve, the participants in that system can benefit as well. The harbour in this simulation can stand for a community, an organisation, a healthcare system, an education system, an industry, an ecosystem, a technological environment, or any other setting where people are affected by common conditions.

## Purpose

The page is an interactive exhibit. It explains the metaphor by letting you raise and lower one tide and watch every boat respond — not by a long essay. The boats do not start from the same place, and they do not always benefit equally. Existing barriers can slow some of them. Removing those barriers lets more of them rise with the same tide.

Nothing here is a forecast, a statistic, or a model of a particular economy, organisation, or population. The indicators are illustrative.

## Interactive features

- **Overall conditions** — a slider from Struggling to Thriving. It is the tide.
- **Show barriers** — reveals an anchor, shallow water, a restricted channel, and a damaged quay. The affected boats still rise, but less fully.
- **Remove barriers** — clears those limits so the same tide can reach more participants.
- **Reset simulation** — returns the harbour to its starting state.
- Participant chips highlight each boat and describe its starting circumstances.
- An insight line and, at the highest tide, a short reflection follow the current state.
- Opportunity, wellbeing, participation, capability, resilience, and access move with the tide. Access and participation ease back while barriers are in place.

## What the scene means

| Element | Meaning |
| --- | --- |
| The tide | The overall conditions within a shared system |
| The boats | The participants affected by those conditions |
| The harbour | The shared environment in which participants operate |
| The barriers | Factors that can limit access to a shared improvement |
| Removing barriers | Targeted action that lets more participants rise with the same tide |

## Run it locally

No build step and no server are required. From this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`. You can also open `index.html` directly in a browser.

## Publish with GitHub Pages

1. Push this repository to GitHub if it is not already there.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and the `/ (root)` folder, then save.
5. Wait for the Pages workflow to finish. The site will be published at `https://<user>.github.io/A-Rising-Tide-Raises-All-Boats/`.

## Project structure

```
index.html          Page structure, harbour graphic, and controls
css/styles.css      Layout, colour, motion, and the reduced-motion rules
js/simulation.js    Tide, boats, barriers, indicators, and the animation loop
favicon.svg         Tab icon
README.md           This file
```

## Accessibility

- Semantic regions, headings, and a skip link to the controls.
- The conditions control is a native slider with a text value, keyboard nudges, and Page Up / Page Down jumps.
- Show barriers is a labelled checkbox, presented as a switch, with an On / Off state that does not depend on colour alone.
- The insight region is a polite live region. A visually hidden status line describes the tide and the barriers.
- Focus styles are visible. Touch targets are at least 44px.
- `prefers-reduced-motion` stops bobbing, wave scroll, flag motion, and smooth scrolling. The tide still changes the scene.
- Indicators use both a bar and a word (Quiet, Limited, Building, Strong, Widespread).

## Licence

Use and adapt the simulation freely for explanation and teaching. Do not present the indicators as measured data.
