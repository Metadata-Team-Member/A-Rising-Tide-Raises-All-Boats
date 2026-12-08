import { test } from "node:test";
import assert from "node:assert/strict";
import { keyAction, createPlayer, SEEK_STEP } from "../src/player.js";
import { chapterStarts, storyLength } from "../src/timeline.js";

test("arrow keys still seek when the Play button has focus", () => {
  assert.equal(keyAction("ArrowRight", "BUTTON"), "forward");
  assert.equal(keyAction("ArrowLeft", "BUTTON"), "back");
  assert.equal(keyAction("ArrowRight", "INPUT", "range"), "forward");
  assert.equal(keyAction("ArrowRight", "BODY"), "forward");
});

test("buttons keep their own Space, everything else toggles", () => {
  assert.equal(keyAction(" ", "BUTTON"), null);
  assert.equal(keyAction(" ", "BODY"), "toggle");
  assert.equal(keyAction(" ", "INPUT", "range"), "toggle");
  assert.equal(keyAction("k", "BUTTON"), "toggle");
});

test("text fields and radio groups keep their keys", () => {
  assert.equal(keyAction("ArrowRight", "INPUT", "text"), null);
  assert.equal(keyAction(" ", "TEXTAREA"), null);
  assert.equal(keyAction("ArrowRight", "INPUT", "radio"), null);
  assert.equal(keyAction(" ", "INPUT", "radio"), null);
  assert.equal(keyAction("x", "BODY"), null);
});

test("chapter keys and Home/End", () => {
  assert.equal(keyAction("]", "BODY"), "next");
  assert.equal(keyAction("PageUp", "BUTTON"), "previous");
  assert.equal(keyAction("Home", "BODY"), "start");
  assert.equal(keyAction("End", "BODY"), "end");
});

test("player seeks, clamps, finishes and replays", () => {
  const p = createPlayer();
  p.apply("forward");
  assert.equal(p.elapsed, SEEK_STEP);
  p.apply("back");
  p.apply("back");
  assert.equal(p.elapsed, 0);
  p.toggle();
  assert.equal(p.playing, true);
  p.step(storyLength("clear") + 1000);
  assert.equal(p.finished, true);
  assert.equal(p.playing, false);
  p.toggle();
  assert.equal(p.elapsed, 0);
  assert.equal(p.playing, true);
});

test("paused players do not advance", () => {
  const p = createPlayer();
  p.step(5000);
  assert.equal(p.elapsed, 0);
});

test("chapter jumps and previous-chapter behaviour", () => {
  const p = createPlayer();
  const starts = chapterStarts("clear");
  p.apply("next");
  assert.equal(p.elapsed, starts[1]);
  p.seek(starts[3] + 3000);
  p.apply("previous");
  assert.equal(p.elapsed, starts[3]);
  p.apply("previous");
  assert.equal(p.elapsed, starts[2]);
});

test("switching endings keeps the shared opening and forks after it", () => {
  const p = createPlayer();
  p.seek(10000);
  p.setMode("more");
  assert.equal(p.elapsed, 10000);
  p.seek(storyLength("more") - 100);
  p.setMode("clear");
  assert.equal(p.elapsed, chapterStarts("clear")[3]);
});
