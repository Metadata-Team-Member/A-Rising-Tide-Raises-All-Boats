// The SVG renderer: the original flat storyboard, now drawn from the shared
// timeline. Used when WebGL is not available.
import { PLACES, LEAK_AT, BLOCKERS, blockerStatus } from "./timeline.js";

const NS = "http://www.w3.org/2000/svg";
const LEFT = 86, RIGHT = 954, TOP = 150, BOTTOM = 372;
const CELL = (RIGHT - LEFT) / 5;
const SX = (x) => LEFT + CELL * x;
const SY = (y) => BOTTOM - 8 - y * (BOTTOM - TOP - 28);
const surfaceY = (level) => BOTTOM - 8 - Math.max(12, level * (BOTTOM - TOP - 28));

export function createSvgScene({ svg }) {
  svg.setAttribute("viewBox", "0 0 1040 500");
  while (svg.lastChild && svg.lastChild.nodeName !== "title" && svg.lastChild.nodeName !== "desc") svg.removeChild(svg.lastChild);
  const el = (name, attrs, parent) => {
    const node = document.createElementNS(NS, name);
    for (const key of Object.keys(attrs)) node.setAttribute(key, attrs[key]);
    (parent || svg).appendChild(node);
    return node;
  };
  const defs = el("defs", {});
  const hatch = el("pattern", { id: "hazard", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
  el("rect", { width: 8, height: 8, fill: "#f2f2ee" }, hatch);
  el("rect", { width: 4, height: 8, fill: "#141414" }, hatch);
  const grid = el("pattern", { id: "grid", width: 8, height: 8, patternUnits: "userSpaceOnUse" }, defs);
  el("rect", { width: 8, height: 8, fill: "#d9dee7" }, grid);
  el("path", { d: "M0 0H8M0 0V8", stroke: "#2b3240", "stroke-width": 2 }, grid);

  el("rect", { width: 1040, height: 500, fill: "#0a1320" });
  el("ellipse", { cx: 520, cy: 400, rx: 460, ry: 28, fill: "#15233a" });
  el("rect", { x: 70, y: 368, width: 900, height: 22, rx: 6, fill: "#5e3b26" });
  el("rect", { x: 108, y: 388, width: 16, height: 52, rx: 3, fill: "#3e2718" });
  el("rect", { x: 916, y: 388, width: 16, height: 52, rx: 3, fill: "#3e2718" });
  const columns = PLACES.map((_, i) => ({
    body: el("rect", { x: SX(i) + 8, width: CELL - 16, fill: "#14606c" }),
    skin: el("rect", { x: SX(i) + 8, width: CELL - 16, height: 7, fill: "#bff6f1" }),
  }));
  const joinedBody = el("rect", { x: LEFT + 14, width: RIGHT - LEFT - 28, fill: "#14606c" });
  const joinedSkin = el("rect", { x: LEFT + 14, width: RIGHT - LEFT - 28, height: 8, fill: "#bff6f1" });
  const boats = PLACES.map(() => {
    const g = el("g", {});
    el("path", { d: "M-18 0 L-12 10 H12 L18 0 Z", fill: "#e6eefb", stroke: "#0a1320", "stroke-width": 1.5 }, g);
    el("path", { d: "M0 0 V-18", stroke: "#e6eefb", "stroke-width": 2 }, g);
    el("path", { d: "M1 -17 L13 -4 L1 -4 Z", fill: "#e6eefb" }, g);
    return g;
  });
  const rings = PLACES.map(() => {
    const g = el("g", {});
    el("circle", { r: 7, class: "ping-ring" }, g);
    el("circle", { r: 7, class: "ping-ring delay" }, g);
    return g;
  });
  const agree = el("g", {});
  [0, 1, 2, 3].forEach((i) => el("line", { x1: SX(i + 0.5) + 16, x2: SX(i + 1.5) - 16, y1: 112, y2: 112, stroke: "#e6eefb", "stroke-width": 2, "stroke-dasharray": "6 4" }, agree));
  el("circle", { cx: 520, cy: 112, r: 12, fill: "#0a1320", stroke: "#e6eefb", "stroke-width": 2.5 }, agree);
  el("path", { d: "M514 112 L518 117 L528 106", fill: "none", stroke: "#e6eefb", "stroke-width": 2.5, "stroke-linecap": "round" }, agree);
  for (const x of [LEFT, RIGHT - 12]) el("rect", { x, y: TOP, width: 12, height: BOTTOM - TOP, rx: 3, fill: "#0e1c30", stroke: "#9ec0ff", "stroke-width": 2 });
  el("rect", { x: LEFT, y: BOTTOM - 8, width: RIGHT - LEFT, height: 12, rx: 3, fill: "#0e1c30", stroke: "#9ec0ff", "stroke-width": 2 });
  const walls = [0, 1, 2, 3].map((i) => el("rect", { x: SX(i + 1) - 8, width: 16, rx: 2, fill: "#5c6f8e", stroke: "#e6eefb", "stroke-width": 2 }));
  const leak = el("g", {});
  el("rect", { x: SX(LEAK_AT.x) - 14, y: SY(LEAK_AT.y) - 14, width: 28, height: 28, fill: "url(#hazard)", stroke: "#141414", "stroke-width": 2 }, leak);
  el("path", { d: `M${SX(LEAK_AT.x) - 6} ${SY(LEAK_AT.y) - 8} l6 6 -4 3 7 6`, fill: "none", stroke: "#000", "stroke-width": 3 }, leak);
  const patch = el("g", { opacity: 0 });
  el("rect", { x: SX(LEAK_AT.x) - 12, y: SY(LEAK_AT.y) - 12, width: 24, height: 24, rx: 3, fill: "#c9d2de", stroke: "#141414", "stroke-width": 2 }, patch);
  el("path", { d: `M${SX(LEAK_AT.x) - 9} ${SY(LEAK_AT.y) - 9} l18 18 M${SX(LEAK_AT.x) + 9} ${SY(LEAK_AT.y) - 9} l-18 18`, stroke: "#141414", "stroke-width": 3 }, patch);
  const leakJet = el("path", { fill: "none", stroke: "#bff6f1", "stroke-width": 3, "stroke-dasharray": "3 5", class: "pour-stream" });
  const neck = el("g", {});
  el("path", { d: "M-44 0 H44 V6 H-44 Z", fill: "#f5b94a", stroke: "#3a2606", "stroke-width": 2 }, neck);
  el("path", { d: "M-16 0 L-4 -14 L-16 -30 H16 L4 -14 L16 0 Z", fill: "#f5b94a", stroke: "#3a2606", "stroke-width": 2 }, neck);
  const lid = el("g", {});
  el("rect", { x: -50, y: -6, width: 100, height: 12, rx: 3, fill: "url(#grid)", stroke: "#2b3240", "stroke-width": 2 }, lid);
  el("path", { d: "M-14 -6 V-16 H14 V-6", fill: "none", stroke: "#2b3240", "stroke-width": 3 }, lid);
  const blockerText = {};
  for (const id of Object.keys(BLOCKERS)) {
    blockerText[id] = el("text", { "text-anchor": "middle", fill: "#e6eefb", "font-size": 14, "font-weight": 700, stroke: "#0a1320", "stroke-width": 4, "paint-order": "stroke" });
  }
  const stream = el("path", { fill: "none", stroke: "#bff6f1", "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": "2 7", class: "pour-stream" });
  const splash = el("circle", { r: 3.2, fill: "#bff6f1" });
  const jug = el("g", {});
  el("path", { d: "M-18 6 C-20 6 -18 -8 -14 -16 C-10 -26 8 -26 12 -16 L16 -8 C24 -10 30 -4 28 4 C26 10 18 8 14 6 L12 14 C8 22 -14 22 -18 6 Z", fill: "#f3eee2", stroke: "#0a1320", "stroke-width": 2.2 }, jug);
  el("path", { d: "M-16 -2 C-30 0 -30 16 -14 12", fill: "none", stroke: "#f3eee2", "stroke-width": 3.2, "stroke-linecap": "round" }, jug);
  el("path", { d: "M-15 0 H13", stroke: "#2aa7c9", "stroke-width": 3 }, jug);
  const crewNodes = [];
  function crewNode(kind, i) {
    if (crewNodes[i]) return crewNodes[i];
    const g = el("g", {});
    if (kind === "jet") {
      el("ellipse", { cx: 0, cy: 12, rx: 3.2, ry: 6, fill: "#ffd27a", class: "flame" }, g);
      el("rect", { x: -5, y: -2, width: 10, height: 12, rx: 2, fill: "#f2f4f8", stroke: "#0a1320" }, g);
      el("circle", { cx: 0, cy: -7, r: 3.4, fill: "#f2f4f8", stroke: "#0a1320" }, g);
    } else {
      el("ellipse", { cx: 1, cy: 0, rx: 9, ry: 4.4, fill: "#ff8a3d", stroke: "#0a1320" }, g);
      el("circle", { cx: 10, cy: -1, r: 3.4, fill: "#e8fbff", stroke: "#0a1320" }, g);
      el("path", { d: "M-8 0 L-15 -4 M-8 0 L-15 4", stroke: "#20242e", "stroke-width": 2 }, g);
    }
    crewNodes[i] = g;
    return g;
  }
  PLACES.forEach((p, i) => {
    const text = el("text", { x: SX(i + 0.5), y: 458, "text-anchor": "middle", fill: "#e6eefb", "font-size": 17, "font-weight": 650 });
    text.textContent = p.label;
  });

  function render(state) {
    const levels = state.levels;
    columns.forEach((c, i) => {
      const y = surfaceY(levels[i]);
      c.body.setAttribute("display", state.one ? "none" : "");
      c.skin.setAttribute("display", state.one ? "none" : "");
      c.body.setAttribute("y", y);
      c.body.setAttribute("height", BOTTOM - y);
      c.skin.setAttribute("y", y);
    });
    const ys = surfaceY(levels[0]);
    joinedBody.setAttribute("display", state.one ? "" : "none");
    joinedSkin.setAttribute("display", state.one ? "" : "none");
    joinedBody.setAttribute("y", ys);
    joinedBody.setAttribute("height", BOTTOM - ys);
    joinedSkin.setAttribute("y", ys);
    boats.forEach((b, i) => b.setAttribute("transform", `translate(${SX(i + 0.5)} ${surfaceY(levels[i]) + 1})`));
    rings.forEach((g, i) => {
      g.setAttribute("opacity", state.rings);
      g.setAttribute("transform", `translate(${SX(i + 0.5)} ${surfaceY(levels[i]) - 22})`);
    });
    agree.setAttribute("opacity", state.agree);
    const sunk = TOP + (BOTTOM - TOP - 14) * state.walls.drop;
    walls.forEach((w) => {
      w.setAttribute("display", state.walls.drop > 0.98 ? "none" : "");
      w.setAttribute("y", sunk);
      w.setAttribute("height", Math.max(0, BOTTOM - sunk));
    });
    patch.setAttribute("opacity", state.leak.patched * (1 - state.leak.gone));
    leak.setAttribute("opacity", 1 - state.leak.gone);
    leakJet.setAttribute("opacity", state.leak.flow);
    leakJet.setAttribute("d", `M${SX(LEAK_AT.x) + 6} ${SY(LEAK_AT.y) + 6} q 14 10 18 ${BOTTOM - SY(LEAK_AT.y) + 2}`);
    const lift = (b) => b.lift * 70 + b.away * 160;
    neck.setAttribute("transform", `translate(${SX(1.5) - b2(state.neck)} ${TOP - lift(state.neck)})`);
    neck.setAttribute("opacity", 1 - state.neck.away);
    lid.setAttribute("transform", `translate(${SX(3.5) + b2(state.lid)} ${TOP - 2 - lift(state.lid)})`);
    lid.setAttribute("opacity", 1 - state.lid.away);
    const tagPos = { leak: [SX(LEAK_AT.x), SY(LEAK_AT.y) - 24], neck: [SX(1.5), TOP - 42 - lift(state.neck)], lid: [SX(3.5), TOP - 26 - lift(state.lid)] };
    for (const id of Object.keys(BLOCKERS)) {
      const status = blockerStatus(state, id);
      const t = blockerText[id];
      t.textContent = status === "cleared" || (id === "leak" && state.leak.patched > 0.6) ? "✓ " + (id === "leak" ? "Patched" : "Lifted away") : "⚠ " + BLOCKERS[id].name;
      t.setAttribute("x", tagPos[id][0]);
      t.setAttribute("y", tagPos[id][1]);
      t.setAttribute("opacity", (status === "cleared" && state.crewPhase === "home") || (id === "leak" && state.leak.gone > 0.2) ? 0 : 1);
    }
    jug.setAttribute("display", state.jug.visible ? "" : "none");
    const jx = SX(state.jug.x), jy = SY(state.jug.y) - 10;
    jug.setAttribute("transform", `translate(${jx - 28} ${jy}) rotate(${state.jug.tilt * 38} 26 0)`);
    const on = state.stream.on;
    stream.setAttribute("opacity", on);
    splash.setAttribute("opacity", on);
    if (on > 0.02) {
      const hits = state.stream.hits;
      const x2 = SX(state.stream.cell + 0.5);
      const y2 = hits === "neck" ? TOP - 30 : hits === "lid" ? TOP - 8 : surfaceY(levels[state.stream.cell]);
      stream.setAttribute("d", `M${jx} ${jy + 4} C ${jx + 4} ${jy + 30}, ${x2} ${(jy + y2) / 2}, ${x2} ${y2}`);
      splash.setAttribute("cx", x2);
      splash.setAttribute("cy", y2);
      splash.setAttribute("r", hits === "lid" ? 7 : 3.2);
    }
    state.crew.forEach((c, i) => {
      const g = crewNode(c.kind, i);
      g.setAttribute("opacity", c.show);
      const x = SX(c.x), y = c.kind === "jet" ? SY(c.y) - 10 : SY(c.y);
      g.setAttribute("transform", c.kind === "jet" ? `translate(${x} ${y})` : `translate(${x} ${y}) scale(${c.face} 1)`);
    });
  }
  function b2(b) {
    return b.away * 120;
  }
  return { kind: "svg", render, resize() {}, dispose() {} };
}
