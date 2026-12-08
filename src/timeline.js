// The story as a pure function of time.
//
// sceneAt(ms, mode) returns everything either renderer needs. It keeps no
// state, so seeking, scrubbing and replaying always land on the same frame.
//
// Units: x is in cells (0..5 across the five containers, cell i is centred on
// i + 0.5). y is a fraction of the tank height (0 = floor, 1 = rim, >1 above).

export const PLACES = [
  { id: "individuals", label: "Individuals", emblem: "●", emblemName: "one dot", keeps: 0.26, blocker: "leak" },
  { id: "families", label: "Families", emblem: "⌂", emblemName: "a house", keeps: 0.36, blocker: "neck" },
  { id: "teams", label: "Teams", emblem: "∴", emblemName: "three dots", keeps: 0.96, blocker: null },
  { id: "communities", label: "Communities", emblem: "⁘", emblemName: "a ring of dots", keeps: 0.2, blocker: "lid" },
  { id: "services", label: "Services", emblem: "✚", emblemName: "a plus", keeps: 0.94, blocker: null },
];

export const BLOCKERS = {
  leak: { cell: 0, name: "Leak", icon: "⚠", pattern: "a white spider crack in the glass" },
  neck: { cell: 1, name: "Narrow neck", icon: "⧗", pattern: "an hourglass funnel with dark chevrons" },
  lid: { cell: 3, name: "Cover", icon: "▦", pattern: "a lid with a crosshatch grid and a handle" },
};

export const MODES = ["clear", "more"];
const KEYS = ["pour", "away", "talk", "agree", "crew", "share", "pour2"];
const START_LEVEL = 0.07;
const RIM = 0.96;
const SECOND_POUR = 0.32;
export const PARKED = { x: 8.2, y: 2.6 };
const JUG_Y = 1.5;
// While a blocker is still in place the jug rides high enough to clear it, so
// it pours down into the funnel instead of sitting on top of it.
const JUG_Y_OVER = { 1: 1.64, 3: 1.52 };

function pose(over) {
  const frame = { pour: 0, away: 0, talk: 0, agree: 0, crew: 0, share: 0, pour2: 0 };
  for (const key of Object.keys(over || {})) frame[key] = over[key];
  return frame;
}

const poured = pose({ pour: 5 });
const gone = pose({ pour: 5, away: 1 });
const talking = pose({ pour: 5, away: 1, talk: 1 });
const agreed = pose({ pour: 5, away: 1, talk: 1, agree: 1 });
const departed = pose({ pour: 5, away: 1, talk: 1, agree: 1, crew: 0.34 });
const worked = pose({ pour: 5, away: 1, talk: 1, agree: 1, crew: 0.74 });
const home = pose({ pour: 5, away: 1, talk: 1, agree: 1, crew: 1, share: 0.85 });
const shared = pose({ pour: 5, away: 1, talk: 1, agree: 1, crew: 1, share: 1 });
const ready = pose({ pour: 5, away: 0, talk: 1, agree: 1, crew: 1, share: 1 });
const lifted = pose({ pour: 5, away: 0, talk: 1, agree: 1, crew: 1, share: 1, pour2: 5 });
const exited = pose({ pour: 5, away: 1, talk: 1, agree: 1, crew: 1, share: 1, pour2: 5 });

const OPENING = [
  { id: "table", title: "Silos", caption: "Five groups share one table, but walls keep them apart. A boat only rises on the resources that reach it.", duration: 5000, from: pose(), to: pose() },
  { id: "round", title: "First pour", caption: "The same amount is poured for every group. Where access is open, the boat rises. The leak loses it on the way, the narrow neck lets only a trickle through, and the cover turns it away.", duration: 13000, from: pose(), to: poured },
  { id: "gap", title: "The gap", key: "Same resources. Unequal access.", caption: "A leak, a narrow neck and a cover keep three boats low.", duration: 4500, from: poured, to: gone },
];

const CLEAR_FIRST = OPENING.concat([
  { id: "talk", title: "Talk", caption: "The boats signal each other. The rings are the conversation: what is blocking access, and who still has resources to share.", duration: 6000, from: gone, to: talking },
  { id: "agree", title: "Agree", caption: "They agree. Clear the blockers together, then share what is already there.", duration: 4000, from: talking, to: agreed },
  { id: "depart", title: "Crews go", caption: "Each boat sends its own people. Divers head for the cracked glass and the walls beside them. Jetpacks fly up to the narrow neck and the cover.", duration: 7000, from: agreed, to: departed },
  { id: "work", title: "Clear", caption: "They work together. The crack is repaired, the walls are chipped until they crumble, and the narrow neck and the cover are lifted away.", duration: 9000, from: departed, to: worked },
  { id: "return", title: "Home", rush: true, caption: "With the blockers gone, the crews swim and fly back to their own boats. Where the walls stood, the waters rush in and clash together.", duration: 6500, from: worked, to: home },
  { id: "share", title: "Share", caption: "The two higher levels share what they have with the others, until everyone meets on one level.", duration: 7000, from: home, to: shared },
  { id: "again", title: "Pour again", caption: "The same resources come around again. This time nothing blocks them, and every boat rises together.", duration: 10000, from: ready, to: lifted },
  { id: "lesson", title: "Lesson", key: "Clear the blockers first, then every boat rises.", caption: "A rising tide raises all boats once nothing blocks the way. What is added then reaches everyone at the same time.", duration: 7000, from: lifted, to: exited },
]);

const POUR_MORE = OPENING.concat([
  { id: "more", title: "Pour more", caption: "This time nobody clears anything. More resources are poured in, and the same blockers catch them again.", duration: 13000, from: pose({ pour: 5, away: 0 }), to: pose({ pour: 5, away: 0, pour2: 5 }) },
  { id: "wider", title: "Still behind", key: "More resources do not fix blocked access.", caption: "Twice the resources, and three boats are still behind. The open containers spill over while the blocked ones only get what gets through.", duration: 8000, from: pose({ pour: 5, away: 0, pour2: 5 }), to: pose({ pour: 5, away: 1, pour2: 5 }) },
]);

export function chaptersFor(mode) {
  return mode === "more" ? POUR_MORE : CLEAR_FIRST;
}

export function storyLength(mode) {
  return chaptersFor(mode).reduce((sum, chapter) => sum + chapter.duration, 0);
}

export function chapterStarts(mode) {
  let acc = 0;
  return chaptersFor(mode).map((chapter) => {
    const start = acc;
    acc += chapter.duration;
    return start;
  });
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export function smooth(p) {
  const t = clamp01(p);
  return t * t * (3 - 2 * t);
}
const lerp = (a, b, t) => a + (b - a) * t;

function frameAt(chapter, progress) {
  const linear = clamp01(progress);
  const next = pose(chapter.from);
  for (const key of KEYS) {
    const from = chapter.from[key];
    const to = chapter.to[key];
    let t = (key === "pour" || key === "pour2") && from !== to ? linear : smooth(linear);
    // Once the walls are gone the water rushes through, then settles.
    if (key === "share" && chapter.rush) t = 1 - Math.pow(1 - linear, 3);
    next[key] = from + (to - from) * t;
  }
  return next;
}

// How much of slot i of a pour has gone in (0..1). The jug spends the first
// 20% of each slot moving, then pours for 62%, then stops.
export function fill(index, pour) {
  return smooth((pour - index - 0.2) / 0.62);
}

export function alone(index, pour) {
  return START_LEVEL + fill(index, pour) * PLACES[index].keeps * 0.9;
}

export const EVEN = [0, 1, 2, 3, 4].reduce((sum, i) => sum + alone(i, 5), 0) / 5;

export function levelsFor(scene, mode) {
  return PLACES.map((place, i) => {
    const held = alone(i, scene.pour);
    if (mode === "more") return Math.min(RIM, held + fill(i, scene.pour2) * place.keeps * 0.9);
    let added = 0;
    for (let j = 0; j < 5; j++) added += fill(j, scene.pour2);
    return Math.min(RIM, held + (EVEN - held) * smooth(scene.share) + (added / 5) * SECOND_POUR);
  });
}

export function crewMotion(crew) {
  const t = clamp01(crew);
  if (t <= 0.001) return { go: 0, fade: 0, work: 0, back: 0, phase: "wait" };
  if (t < 0.34) {
    const leave = t / 0.34;
    return { go: smooth(leave), fade: Math.min(1, leave * 5), work: 0, back: 0, phase: "out" };
  }
  if (t < 0.74) return { go: 1, fade: 1, work: (t - 0.34) / 0.4, back: 0, phase: "work" };
  const back = (t - 0.74) / 0.26;
  return { go: 1 - smooth(back), fade: 1 - smooth(Math.max(0, (back - 0.78) / 0.22)), work: 1, back, phase: t >= 1 ? "home" : "back" };
}

// Each boat sends its own crew to the blocker or wall beside it.
export const JOBS = [
  { kind: "leak", from: 0, slot: 0, slots: 2 },
  { kind: "wall", from: 0, wall: 0, side: "left", slot: 1, slots: 2 },
  { kind: "jet", from: 1, slot: 0, slots: 3 },
  { kind: "wall", from: 1, wall: 0, side: "right", slot: 1, slots: 3 },
  { kind: "wall", from: 1, wall: 1, side: "left", slot: 2, slots: 3 },
  { kind: "wall", from: 2, wall: 1, side: "right", slot: 0, slots: 2 },
  { kind: "wall", from: 2, wall: 2, side: "left", slot: 1, slots: 2 },
  { kind: "jet", from: 3, slot: 0, slots: 3 },
  { kind: "wall", from: 3, wall: 2, side: "right", slot: 1, slots: 3 },
  { kind: "wall", from: 3, wall: 3, side: "left", slot: 2, slots: 3 },
  { kind: "wall", from: 4, wall: 3, side: "right", slot: 0, slots: 2 },
  { kind: "wall", from: 4, wall: 3, side: "right", slot: 1, slots: 2, yOff: 0.22 },
];

export const LEAK_AT = { x: 0.66, y: 0.17 };

// One continuous water surface across all five cells. Each wall is a step
// between two levels; while a wall stands the step hides inside it, and as the
// wall crumbles the step widens into a smooth slope, so nothing can snap.
export function waterWidths(crumble) {
  const w = 0.025 + 0.45 * smooth(crumble);
  return [w, w, w, w];
}

// When the walls crumble the high water rushes into the low cells. Each former
// wall sends a surge front into the lower side; two fronts racing into one low
// cell meet in its middle and clash, then everything settles. Returned as
// bumps {x, a, w} (cells, fraction of tank height, half-width in cells).
export function clashBumps(back, mode = "clear") {
  if (mode !== "clear" || back <= 0 || back >= 1) return [];
  const before = PLACES.map((_, i) => alone(i, 5));
  const travel = 0.5 * smooth(back / 0.45);
  const env = Math.sin(Math.PI * clamp01(back / 0.85)) * (1 - 0.35 * back);
  const out = [];
  for (let k = 0; k < 4; k++) {
    const diff = before[k + 1] - before[k];
    const dir = diff > 0 ? -1 : 1; // run toward the lower side
    const a = Math.min(0.085, 0.32 * Math.abs(diff)) * env;
    out.push({ x: k + 1 + dir * travel, a, w: 0.16 + 0.1 * travel });
  }
  return out;
}

export function surfaceAt(x, levels, widths, bumps = []) {
  let h = levels[0];
  for (const b of bumps) h += b.a * Math.exp(-(((x - b.x) / b.w) ** 2));
  for (let k = 0; k < 4; k++) {
    const b = k + 1;
    const w = widths[k];
    const t = Math.min(1, Math.max(0, (x - (b - w)) / (2 * w)));
    h += (levels[k + 1] - levels[k]) * t * t * (3 - 2 * t);
  }
  return h;
}

function jobTarget(job, lift, levels, crumble) {
  // The leak diver works from the left of the crack, in front of the glass's
  // inner face, so nothing hides them.
  if (job.kind === "leak") return { x: LEAK_AT.x - 0.19, y: LEAK_AT.y - 0.01, face: 1 };
  if (job.kind === "jet") return { x: job.from + 0.5, y: 1.06 + lift * 0.32, face: 1 };
  const wallX = job.wall + 1;
  const cell = job.side === "left" ? job.wall : job.wall + 1;
  const stagger = ((job.from * 7 + job.slot * 3) % 5) * 0.045;
  const swim = Math.max(0.1, Math.min(0.3, levels[cell] - 0.1)) + stagger + (job.yOff || 0) * Math.min(1, levels[cell]);
  const y = swim;
  // Close enough for the hammer to hit the wall; back off as it crumbles.
  const off = 0.15 + 0.14 * smooth(crumble);
  return job.side === "left" ? { x: wallX - off, y, face: 1 } : { x: wallX + off, y, face: -1 };
}

function jugState(pour, blocked) {
  const heightFor = (i) => (blocked && JUG_Y_OVER[i]) || JUG_Y;
  if (pour >= 5) return { x: 4.5, y: JUG_Y, stream: 0, tilt: 0, index: 4 };
  const index = Math.min(4, Math.floor(Math.max(0, pour)));
  const frac = pour - Math.floor(pour);
  let x = index + 0.5;
  let y = heightFor(index);
  if (frac < 0.2) {
    const k = smooth(frac / 0.2);
    const fromX = index > 0 ? index - 0.5 : PARKED.x;
    const fromY = index > 0 ? heightFor(index - 1) : PARKED.y;
    x = lerp(fromX, x, k);
    y = lerp(fromY, y, k) + (index > 0 ? Math.sin(Math.PI * k) * 0.06 : 0);
  }
  // Tilt leads the stream a little, so the jug visibly tips before it pours.
  const tilt = frac < 0.16 ? 0 : frac > 0.9 ? 0 : Math.min(1, (frac - 0.16) / 0.06, (0.9 - frac) / 0.06);
  const stream = frac >= 0.2 && frac <= 0.82 ? Math.min((frac - 0.2) / 0.05, (0.82 - frac) / 0.06, 1) : 0;
  return { x, y, stream: clamp01(stream), tilt: clamp01(tilt), index };
}

export function atTime(ms, mode = "clear") {
  const chapters = chaptersFor(mode);
  const total = storyLength(mode);
  const t = Math.min(total, Math.max(0, ms));
  let acc = 0;
  for (let i = 0; i < chapters.length; i++) {
    if (t < acc + chapters[i].duration || i === chapters.length - 1) {
      const progress = (t - acc) / chapters[i].duration;
      return { scene: frameAt(chapters[i], progress), chapter: chapters[i], index: i, progress: clamp01(progress), percent: (t / total) * 100, ms: t, total };
    }
    acc += chapters[i].duration;
  }
  return null;
}

export function sceneAt(ms, mode = "clear") {
  const now = atTime(ms, mode);
  const scene = now.scene;
  const motion = crewMotion(scene.crew);
  // As soon as the walls crumble the water starts to run; the rush in the
  // Home chapter carries on from there without a jump.
  const crumbleEarly = mode === "clear" ? clamp01((motion.work - 0.7) / 0.3) : 0;
  const levels = levelsFor(mode === "clear" ? { ...scene, share: Math.max(scene.share, 0.3 * smooth(crumbleEarly)) } : scene, mode);
  // Divers chip at the walls; cracks spread, then the walls crumble to rubble.
  const crack = mode === "clear" ? smooth((motion.work - 0.05) / 0.62) : 0;
  const crumble = mode === "clear" ? clamp01((motion.work - 0.7) / 0.3) : 0;
  const open = crumble;
  const spread = Math.max(...levels) - Math.min(...levels);
  const one = mode === "clear" && spread < 0.045 && scene.share > 0.92;
  const lift = clamp01((motion.work - 0.15) / 0.85);
  const carryAway = motion.phase === "back" || motion.phase === "home" ? smooth(Math.min(1, motion.back * 1.6)) : 0;
  const patched = clamp01((motion.work - 0.4) / 0.3);
  // Once the walls are gone and the water is shared, the mended panel has done
  // its job: it shrinks away instead of lingering in the final frame.
  const gone = smooth((scene.share - 0.55) / 0.4);
  const leakFlow = (1 - patched) * smooth((levels[0] - LEAK_AT.y + 0.02) / 0.05);

  // The jug: which pour, where, and what its stream hits.
  const second = scene.pour2 > 0.001;
  const pouring = second ? scene.pour2 : Math.min(scene.pour, 5);
  const blocked = mode === "more" || !second;
  const base = jugState(pouring, blocked);
  const away = smooth(scene.away);
  const jug = {
    x: lerp(base.x, PARKED.x, away),
    y: lerp(base.y, PARKED.y, away),
    tilt: base.tilt * (1 - away),
    stream: base.stream * (1 - away),
    index: base.index,
    visible: away < 0.999 || pouring > 0,
  };
  const hits = !blocked ? "water" : (PLACES[jug.index].blocker || "water");
  const stream = { on: jug.stream, cell: jug.index, hits };

  const crew = JOBS.map((job) => {
    const homeX = job.from + 0.5 + (job.slot - (job.slots - 1) / 2) * 0.13;
    const homeY = levels[job.from] + 0.03;
    const target = jobTarget(job, lift, levels, open);
    const outward = target.x >= homeX ? 1 : -1;
    return {
      kind: job.kind,
      from: job.from,
      x: lerp(homeX, target.x, motion.go),
      y: lerp(homeY, target.y, motion.go),
      face: motion.phase === "work" ? target.face : motion.phase === "back" ? -outward : outward,
      show: motion.fade,
      go: motion.go,
      // Hammering stops once there is nothing left to hit.
      working: motion.phase === "work" && (job.kind === "wall" ? crack < 1 : job.kind === "leak" ? patched < 1 : true),
    };
  });

  const rings = scene.talk * (1 - scene.agree * 0.55) * (1 - Math.min(1, scene.crew * 4));
  const agree = scene.agree * (1 - Math.max(Math.min(1, scene.crew * 3), scene.pour2));
  const slosh = mode === "clear" ? Math.max(open * (1 - open) * 2.4, Math.sin(Math.PI * smooth(scene.share)) * 0.9) : 0;
  // Water lost through the leak collects in the tray.
  const tray = mode === "more" ? Math.min(1, fill(0, scene.pour) * 0.7 + fill(0, scene.pour2) * 0.3) : fill(0, scene.pour) * 0.7;

  return {
    ms: now.ms,
    total: now.total,
    percent: now.percent,
    mode,
    chapter: now.chapter,
    chapterIndex: now.index,
    chapterProgress: now.progress,
    scene,
    levels,
    one,
    walls: { crack, crumble, drop: crumble },
    water: { widths: waterWidths(crumble), bumps: clashBumps(motion.phase === "back" ? motion.back : 0, mode) },
    leak: { patched: mode === "clear" ? patched : 0, gone: mode === "clear" ? gone : 0, flow: mode === "clear" ? leakFlow : smooth((levels[0] - LEAK_AT.y + 0.02) / 0.05) },
    neck: { lift: mode === "clear" ? lift : 0, away: mode === "clear" ? carryAway : 0 },
    lid: { lift: mode === "clear" ? lift : 0, away: mode === "clear" ? carryAway : 0 },
    jug,
    stream,
    crew,
    crewPhase: motion.phase,
    rings,
    agree,
    slosh,
    tray,
  };
}

const describeLevel = (v) => (v > 0.75 ? "high" : v > 0.45 ? "halfway" : "low");

export function blockerStatus(state, id) {
  if (state.mode === "more") return "blocking";
  if (id === "leak") return state.leak.patched >= 1 ? "cleared" : state.leak.patched > 0 ? "clearing" : "blocking";
  const b = state[id];
  return b.away >= 1 ? "cleared" : b.lift > 0 ? "clearing" : "blocking";
}

export function describe(state) {
  const levels = state.one
    ? `All five boats float on one shared level, ${describeLevel(state.levels[0])}.`
    : "Boats: " + PLACES.map((p, i) => `${p.label} ${describeLevel(state.levels[i])}`).join(", ") + ".";
  const blockers = Object.keys(BLOCKERS)
    .map((id) => `${BLOCKERS[id].name} on ${PLACES[BLOCKERS[id].cell].label}: ${blockerStatus(state, id)}`)
    .join("; ");
  const walls = state.walls.crumble >= 0.98 ? "The walls have crumbled to rubble on the floor." : state.walls.crumble > 0 ? "The walls are crumbling." : state.walls.crack > 0 ? "The divers are chipping cracks into the walls." : "Walls separate the five containers.";
  const jug = state.jug.stream > 0.1 ? ` The jug is pouring into ${PLACES[state.stream.cell].label}.` : "";
  return `${levels} ${walls} ${blockers}.${jug}`;
}
