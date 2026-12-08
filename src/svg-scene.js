// The SVG renderer: the original flat storyboard, now drawn from the shared
// timeline. Used when WebGL is not available.
import { PLACES, LEAK_AT, BLOCKERS, blockerStatus, surfaceAt, smooth, clamp01 } from "./timeline.js";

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
  const grid = el("pattern", { id: "grid", width: 8, height: 8, patternUnits: "userSpaceOnUse" }, defs);
  el("rect", { width: 8, height: 8, fill: "#d9dee7" }, grid);
  el("path", { d: "M0 0H8M0 0V8", stroke: "#2b3240", "stroke-width": 2 }, grid);

  el("rect", { width: 1040, height: 500, fill: "#0a1320" });
  el("ellipse", { cx: 520, cy: 400, rx: 460, ry: 28, fill: "#15233a" });
  el("rect", { x: 70, y: 368, width: 900, height: 22, rx: 6, fill: "#5e3b26" });
  el("rect", { x: 108, y: 388, width: 16, height: 52, rx: 3, fill: "#3e2718" });
  el("rect", { x: 916, y: 388, width: 16, height: 52, rx: 3, fill: "#3e2718" });
  // One water shape for all five cells, sampled from the shared surface
  // profile, so the merge after the walls crumble has no seam.
  const waterBody = el("path", { fill: "#14606c" });
  const waterSkin = el("path", { fill: "none", stroke: "#bff6f1", "stroke-width": 6, "stroke-linejoin": "round" });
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
  // Walls: stacked stone blocks with a crack that spreads, then the blocks
  // tumble into a low pile on the floor.
  const BLOCKS = 7;
  const blockH = (BOTTOM - 8 - TOP) / BLOCKS;
  const walls = [0, 1, 2, 3].map((i) => {
    const g = el("g", {});
    const blocks = Array.from({ length: BLOCKS }, (_, b) => el("rect", { x: -8, y: -blockH / 2 + 1, width: 16, height: blockH - 2, rx: 2, fill: b % 2 ? "#5c6f8e" : "#6e809e", stroke: "#e6eefb", "stroke-width": 1.5 }, g));
    const crackPath = el("path", { d: `M0 ${BOTTOM - 70} l-5 -14 6 -12 -6 -16 5 -14 -4 -18 6 -16 -5 -20 4 -18 M0 ${BOTTOM - 70} l5 16 -6 14 4 18`, fill: "none", stroke: "#0a1320", "stroke-width": 3, "stroke-dasharray": "260", "stroke-dashoffset": "260", "stroke-linecap": "round" }, g);
    return { g, blocks, crackPath, x: SX(i + 1) };
  });
  const leak = el("g", {});
  const crack = el("g", {}, leak);
  const cx0 = SX(LEAK_AT.x), cy0 = SY(LEAK_AT.y);
  const crackD = `M${cx0} ${cy0} l-9 -6 -6 -9 M${cx0} ${cy0} l8 -7 4 -10 M${cx0} ${cy0} l11 3 8 -2 M${cx0} ${cy0} l6 9 2 9 M${cx0} ${cy0} l-7 8 -9 4 M${cx0} ${cy0} l-12 1 M${cx0 - 9} ${cy0 - 6} l8 -8 9 3 M${cx0 + 6} ${cy0 + 9} l-8 3 -5 -4`;
  el("path", { d: crackD, fill: "none", stroke: "#05070a", "stroke-width": 5, "stroke-linecap": "round" }, crack);
  el("path", { d: crackD, fill: "none", stroke: "#f7fbff", "stroke-width": 2, "stroke-linecap": "round" }, crack);
  el("circle", { cx: cx0, cy: cy0, r: 3.5, fill: "#05070a" }, crack);
  const patch = el("g", { opacity: 0 });
  el("circle", { cx: cx0, cy: cy0, r: 15, fill: "#dce6f0", stroke: "#1a2333", "stroke-width": 3 }, patch);
  for (const [dx, dy] of [[-7, -7], [7, -7], [7, 7], [-7, 7]]) el("circle", { cx: cx0 + dx, cy: cy0 + dy, r: 2, fill: "#1a2333" }, patch);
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
    const widths = state.water ? state.water.widths : [0.025, 0.025, 0.025, 0.025];
    const bumps = state.water ? state.water.bumps : [];
    const level = (x) => surfaceAt(x, levels, widths, bumps);
    const pts = [];
    for (let k = 0; k <= 120; k++) {
      const x = 0.03 + (k / 120) * 4.94;
      pts.push(`${SX(x).toFixed(1)} ${surfaceY(level(x)).toFixed(1)}`);
    }
    waterSkin.setAttribute("d", `M${pts.join(" L")}`);
    waterBody.setAttribute("d", `M${pts.join(" L")} L${SX(4.97).toFixed(1)} ${BOTTOM} L${SX(0.03).toFixed(1)} ${BOTTOM} Z`);
    boats.forEach((b, i) => b.setAttribute("transform", `translate(${SX(i + 0.5)} ${surfaceY(level(i + 0.5)) + 1})`));
    rings.forEach((g, i) => {
      g.setAttribute("opacity", state.rings);
      g.setAttribute("transform", `translate(${SX(i + 0.5)} ${surfaceY(levels[i]) - 22})`);
    });
    agree.setAttribute("opacity", state.agree);
    const crackK = state.walls.crack || 0;
    const crumble = state.walls.crumble || 0;
    walls.forEach((w, i) => {
      w.g.setAttribute("transform", `translate(${w.x} 0)`);
      w.crackPath.setAttribute("stroke-dashoffset", String(260 * (1 - crackK)));
      w.crackPath.setAttribute("opacity", String(1 - clamp01(crumble * 4)));
      w.blocks.forEach((r, b) => {
        const restY = BOTTOM - 8 - (b + 0.5) * blockH;
        const local = clamp01((crumble - 0.05 - (b / BLOCKS) * 0.25 - ((i * 3 + b) % 4) * 0.04) / 0.5);
        const fall = local * local;
        const side = (b + i) % 2 ? 1 : -1;
        const pileX = side * (6 + ((b * 7) % 5) * 5);
        const pileY = BOTTOM - 13 - ((b * 3) % 3) * 5;
        const x = pileX * smooth(local);
        const y = restY + (pileY - restY) * fall;
        r.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(side * 90 * fall).toFixed(1)}) scale(${(1 - 0.35 * smooth(local)).toFixed(3)})`);
      });
    });
    patch.setAttribute("opacity", smooth(state.leak.patched * 1.4) * (1 - state.leak.gone));
    const closed = 1 - 0.85 * smooth(state.leak.patched);
    crack.setAttribute("transform", `translate(${cx0} ${cy0}) scale(${closed.toFixed(3)}) translate(${-cx0} ${-cy0})`);
    leak.setAttribute("opacity", 1 - state.leak.gone);
    leakJet.setAttribute("opacity", state.leak.flow);
    leakJet.setAttribute("d", `M${cx0} ${cy0} q 16 4 22 ${BOTTOM - cy0 + 2}`);
    const lift = (b) => b.lift * 70 + b.away * 160;
    neck.setAttribute("transform", `translate(${SX(1.5) - b2(state.neck)} ${TOP - lift(state.neck)})`);
    neck.setAttribute("opacity", 1 - state.neck.away);
    lid.setAttribute("transform", `translate(${SX(3.5) + b2(state.lid)} ${TOP - 2 - lift(state.lid)})`);
    lid.setAttribute("opacity", 1 - state.lid.away);
    const tagPos = { leak: [SX(LEAK_AT.x) + 52, SY(LEAK_AT.y) + 5], neck: [SX(1.5), TOP - 42 - lift(state.neck)], lid: [SX(3.5), TOP - 26 - lift(state.lid)] };
    for (const id of Object.keys(BLOCKERS)) {
      const status = blockerStatus(state, id);
      const t = blockerText[id];
      t.textContent = status === "cleared" || (id === "leak" && state.leak.patched > 0.6) ? "✓ " + (id === "leak" ? "Repaired" : "Lifted away") : "⚠ " + BLOCKERS[id].name;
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
      g.setAttribute("transform", c.kind === "jet" ? `translate(${x} ${y}) scale(0.78)` : `translate(${x} ${y}) scale(${0.75 * c.face} 0.75)`);
    });
  }
  function b2(b) {
    return b.away * 120;
  }
  return { kind: "svg", render, resize() {}, dispose() {} };
}
