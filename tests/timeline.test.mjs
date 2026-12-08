import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneAt, storyLength, chaptersFor, chapterStarts, levelsFor, atTime, EVEN, MODES, PLACES, describe } from "../src/timeline.js";
import * as T from "../src/timeline.js";

test("every frame is a pure function of time (seeking is deterministic)", () => {
  for (const mode of MODES) {
    const total = storyLength(mode);
    const times = [];
    for (let t = 0; t <= total; t += 997) times.push(t);
    const forward = times.map((t) => JSON.stringify(sceneAt(t, mode)));
    const shuffled = [...times].reverse().map((t) => JSON.stringify(sceneAt(t, mode))).reverse();
    assert.deepEqual(forward, shuffled, `${mode}: frames differ when visited in another order`);
    assert.equal(JSON.stringify(sceneAt(12345, mode)), JSON.stringify(sceneAt(12345, mode)));
  }
});

test("time is clamped to the story", () => {
  const total = storyLength("clear");
  assert.equal(sceneAt(-500).ms, 0);
  assert.equal(sceneAt(total + 9999).ms, total);
  assert.equal(sceneAt(total + 9999).chapter.id, "lesson");
});

test("chapter starts line up with chapter lookups", () => {
  for (const mode of MODES) {
    const starts = chapterStarts(mode);
    chaptersFor(mode).forEach((chapter, i) => {
      assert.equal(atTime(starts[i] + 1, mode).chapter.id, chapter.id);
    });
  }
});

test("sharing conserves the total volume of water", () => {
  const chapters = chaptersFor("clear");
  const starts = chapterStarts("clear");
  const share = chapters.findIndex((c) => c.id === "share");
  const ret = chapters.findIndex((c) => c.id === "return");
  const sum = (levels) => levels.reduce((a, b) => a + b, 0);
  const before = sum(sceneAt(starts[ret], "clear").levels);
  for (let t = starts[ret]; t <= starts[share] + chapters[share].duration; t += 250) {
    const total = sum(sceneAt(t, "clear").levels);
    assert.ok(Math.abs(total - before) < 1e-9, `volume changed at ${t}ms: ${total} vs ${before}`);
  }
  const after = sceneAt(starts[share] + chapters[share].duration - 1, "clear").levels;
  for (const level of after) assert.ok(Math.abs(level - EVEN) < 0.01, "everyone meets on one level");
});

test("the same pour reaches open containers and not blocked ones", () => {
  const poured = levelsFor({ pour: 5, pour2: 0, share: 0 }, "clear");
  const open = PLACES.map((p, i) => [p, poured[i]]).filter(([p]) => !p.blocker);
  const blocked = PLACES.map((p, i) => [p, poured[i]]).filter(([p]) => p.blocker);
  for (const [, o] of open) for (const [, b] of blocked) assert.ok(o > b + 0.3);
});

test("clearing first ends level; pouring more leaves three boats behind", () => {
  const clearEnd = sceneAt(storyLength("clear"), "clear").levels;
  assert.ok(Math.max(...clearEnd) - Math.min(...clearEnd) < 0.01);
  const moreEnd = sceneAt(storyLength("more"), "more").levels;
  assert.ok(Math.max(...moreEnd) - Math.min(...moreEnd) > 0.2);
  const behind = moreEnd.filter((v) => v < 0.8).length;
  assert.equal(behind, 3);
});

test("the jug leaves the scene at the end and never pours while parked", () => {
  for (const mode of MODES) {
    const end = sceneAt(storyLength(mode), mode);
    assert.equal(end.jug.stream, 0);
    assert.ok(end.jug.x > 6, "jug is off stage");
  }
  assert.ok(sceneAt(0).jug.x > 6, "jug starts off stage");
});

test("blockers stop the first pour, and the second pour lands in water", () => {
  const starts = chapterStarts("clear");
  const round = starts[1];
  const pourAt = (cell, offset) => round + ((cell + 0.5) / 5) * chaptersFor("clear")[1].duration + offset;
  assert.equal(sceneAt(pourAt(1, 0)).stream.hits, "neck");
  assert.equal(sceneAt(pourAt(3, 0)).stream.hits, "lid");
  assert.equal(sceneAt(pourAt(2, 0)).stream.hits, "water");
  const again = chaptersFor("clear").findIndex((c) => c.id === "again");
  const s = sceneAt(starts[again] + chaptersFor("clear")[again].duration * (3.5 / 5));
  assert.equal(s.stream.hits, "water");
  assert.ok(s.stream.on > 0.5);
});

test("the description names every blocker in words", () => {
  const text = describe(sceneAt(20000));
  for (const word of ["Leak", "Narrow neck", "Cover", "Individuals", "Services"]) assert.ok(text.includes(word), word);
});

test("no frame contains NaN or undefined numbers", () => {
  const bad = (value, path) => {
    if (typeof value === "number") assert.ok(Number.isFinite(value), `${path} is ${value}`);
    else if (value && typeof value === "object") for (const k of Object.keys(value)) bad(value[k], `${path}.${k}`);
  };
  for (const mode of MODES) for (let t = 0; t <= storyLength(mode); t += 250) {
    const s = sceneAt(t, mode);
    bad(s, `${mode}@${t}`);
    for (const k of ["x", "y", "tilt", "stream"]) assert.equal(typeof s.jug[k], "number", `jug.${k} at ${t}`);
  }
});

test("the mended leak panel is gone by the lesson, and stays in the other ending", () => {
  const end = sceneAt(storyLength("clear"), "clear");
  assert.equal(end.leak.patched, 1);
  assert.equal(end.leak.gone, 1);
  // Never goes before the patch is in and the crew is home.
  const starts = chapterStarts("clear");
  const chapters = chaptersFor("clear");
  const ret = chapters.findIndex((c) => c.id === "return");
  for (let t = 0; t < starts[ret]; t += 500) assert.equal(sceneAt(t, "clear").leak.gone, 0);
  assert.equal(sceneAt(storyLength("more"), "more").leak.gone, 0);
});

test("the jug rides above the blockers while it pours onto them", () => {
  const starts = chapterStarts("clear");
  const round = starts[1];
  const dur = chaptersFor("clear")[1].duration;
  const mid = (cell) => sceneAt(round + ((cell + 0.5) / 5) * dur);
  const neckJug = mid(1).jug;
  const lidJug = mid(3).jug;
  const openJug = mid(2).jug;
  assert.ok(neckJug.y > openJug.y + 0.08, "higher over the neck");
  assert.ok(lidJug.y >= openJug.y);
  assert.ok(neckJug.tilt > 0.5, "tipped while pouring");
});

test("the water surface is continuous across the tank and from frame to frame", () => {
  const { surfaceAt } = T;
  const total = T.storyLength("clear");
  let prev = null;
  for (let ms = 0; ms <= total; ms += 40) {
    const s = T.sceneAt(ms, "clear");
    const prof = [];
    for (let k = 0; k <= 500; k++) prof.push(surfaceAt(k / 100, s.levels, s.water.widths, s.water.bumps));
    if (s.walls.crumble > 0.6) {
      // Once the walls are mostly down, no seam: neighbouring samples stay close.
      for (let k = 1; k < prof.length; k++) assert.ok(Math.abs(prof[k] - prof[k - 1]) < 0.02, `seam at x=${k / 100}, ${ms}ms`);
    }
    if (prev) for (let k = 0; k < prof.length; k += 25) assert.ok(Math.abs(prof[k] - prev[k]) < 0.045, `jump at ${ms}ms x=${k / 100}`);
    prev = prof;
  }
});

test("divers chip until the walls crack through, then the walls crumble and the crews swim home", () => {
  const total = T.storyLength("clear");
  let crackedAt = null;
  let crumbledAt = null;
  for (let ms = 0; ms <= total; ms += 50) {
    const s = T.sceneAt(ms, "clear");
    if (crackedAt === null && s.walls.crack >= 1) crackedAt = ms;
    if (crumbledAt === null && s.walls.crumble >= 1) crumbledAt = ms;
    assert.ok(s.walls.crumble === 0 || s.walls.crack >= 0.99, "nothing crumbles before it has cracked");
    for (const c of s.crew) if (c.kind === "wall" && s.walls.crack >= 1) assert.equal(c.working, false);
    if (s.water.bumps.length) assert.equal(s.crewPhase, "back", "the waters clash while the crews swim back");
  }
  assert.ok(crackedAt !== null && crumbledAt !== null && crackedAt < crumbledAt);
  const home = T.sceneAt(T.chapterStarts("clear")[T.chaptersFor("clear").findIndex((c) => c.id === "return")] + 2000, "clear");
  assert.ok(home.water.bumps.some((b) => b.a > 0.03), "a visible surge while the crews swim back");
  const more = T.sceneAt(T.storyLength("more") - 1, "more");
  assert.equal(more.walls.crumble, 0);
});

test("the leak diver repairs the crack from the left", () => {
  const work = T.chapterStarts("clear")[T.chaptersFor("clear").findIndex((c) => c.id === "work")];
  const s = T.sceneAt(work + 3000, "clear");
  const diver = s.crew.find((c) => c.kind === "leak");
  assert.ok(diver.x < T.LEAK_AT.x - 0.1);
  assert.equal(diver.face, 1);
});

test("the message lines are short, and sit only on the three moments that need them", () => {
  const keyed = [];
  for (const mode of MODES) {
    for (const c of chaptersFor(mode)) {
      assert.ok(c.caption.length > 20 && c.caption.length < 230, `caption length of ${c.id}`);
      if (c.key) {
        keyed.push(c.id);
        assert.ok(c.key.length <= 52, `key line of ${c.id} is short`);
      }
    }
  }
  assert.deepEqual([...new Set(keyed)].sort(), ["gap", "lesson", "wider"]);
});

test("each story ends on a chapter that offers the other ending", () => {
  assert.equal(chaptersFor("clear").at(-1).id, "lesson");
  assert.equal(chaptersFor("more").at(-1).id, "wider");
});
