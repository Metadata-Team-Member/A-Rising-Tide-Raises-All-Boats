// Page wiring: playback, controls, captions and choosing a renderer.
import { sceneAt, chaptersFor, chapterStarts, describe } from "./timeline.js";
import { createPlayer, keyAction } from "./player.js";
import { createSvgScene } from "./svg-scene.js";
import { createThreeScene, webglAvailable } from "./three-scene.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const reduced = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false;
const player = createPlayer(params.get("mode") === "more" ? "more" : "clear");
if (params.has("t")) player.seek(Number(params.get("t")) * 1000 || 0);

const cap = $("cap");
const capKey = $("cap-key");
const capText = $("cap-text");
const other = $("other");
const desc = $("scene-desc");
const seek = $("seek");
const time = $("time");
const playLabel = $("play-label");
const playIcon = $("play-icon");
const chips = $("chips");
let view = null;
let raf = 0;
let last = 0;
let capId = "";
let descText = "";

const mmss = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function buildChips() {
  chips.innerHTML = "";
  chaptersFor(player.mode).forEach((chapter, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.index = String(i);
    b.innerHTML = `<span class="num" aria-hidden="true">${i + 1}</span><span class="title">${chapter.title}</span>`;
    b.setAttribute("aria-label", `Chapter ${i + 1}: ${chapter.title}`);
    b.addEventListener("click", () => {
      player.jump(i);
      kick();
    });
    li.appendChild(b);
    chips.appendChild(li);
  });
  seek.max = String(player.total);
}

function updateUi(state) {
  const chapters = chaptersFor(player.mode);
  if (capId !== player.mode + state.chapter.id) {
    capId = player.mode + state.chapter.id;
    capKey.textContent = state.chapter.key || "";
    capKey.hidden = !state.chapter.key;
    capText.textContent = state.chapter.caption;
    if (!reduced) {
      cap.classList.remove("in");
      void cap.offsetWidth;
      cap.classList.add("in");
    }
    chips.querySelectorAll(".chip").forEach((b, i) => {
      if (i === state.chapterIndex) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    const active = chips.querySelector('[aria-current="step"]');
    if (active && active.scrollIntoView && chips.scrollWidth > chips.clientWidth) active.scrollIntoView({ block: "nearest", inline: "center" });
  }
  // At the very end of each story, offer the other one, quietly, in the caption.
  const last = state.chapterIndex === chapters.length - 1;
  const want = last ? (player.mode === "clear" ? "See what happens if we just pour more" : "See what happens if we clear the blockers first") : "";
  if (other.textContent !== want) other.textContent = want;
  other.hidden = !want;
  const text = describe(state);
  if (text !== descText) {
    descText = text;
    desc.textContent = text;
  }
  seek.value = String(Math.round(state.ms));
  seek.setAttribute("aria-valuetext", `Chapter ${state.chapterIndex + 1} of ${chapters.length}, ${state.chapter.title}: ${mmss(state.ms)} of ${mmss(state.total)}`);
  seek.style.setProperty("--pct", `${state.percent.toFixed(2)}%`);
  time.textContent = `${mmss(state.ms)} / ${mmss(state.total)}`;
  const label = player.finished ? "Play again" : player.playing ? "Pause" : "Play";
  if (playLabel.textContent !== label) {
    playLabel.textContent = label;
    playIcon.className = "glyph " + (player.playing ? "pause" : player.finished ? "replay" : "play");
  }
  document.body.dataset.chapter = state.chapter.id;
}

function draw() {
  const state = sceneAt(player.elapsed, player.mode);
  if (view) view.render(state);
  updateUi(state);
  window.__story = { ms: player.elapsed, chapter: state.chapter.id, renderer: view ? view.kind : "none", playing: player.playing };
}

function loop(now) {
  raf = 0;
  const dt = Math.min(48, now - last);
  last = now;
  player.step(dt);
  draw();
  // Only keep the loop alive while playing; a paused story costs nothing.
  if (player.playing) raf = requestAnimationFrame(loop);
}

function kick() {
  if (player.playing && !raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  draw();
}

$("play").addEventListener("click", () => {
  player.toggle();
  kick();
});
$("restart").addEventListener("click", () => {
  player.restart();
  kick();
});
seek.addEventListener("input", () => {
  player.seek(Number(seek.value));
  draw();
});
other.addEventListener("click", () => {
  const next = player.mode === "clear" ? "more" : "clear";
  const radio = document.querySelector(`input[name="mode"][value="${next}"]`);
  radio.checked = true;
  player.setMode(next);
  player.playing = true;
  capId = "";
  buildChips();
  kick();
});
document.querySelectorAll('input[name="mode"]').forEach((radio) => {
  if (radio.value === player.mode) radio.checked = true;
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    player.setMode(radio.value);
    capId = "";
    buildChips();
    kick();
  });
});
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target || {};
  const action = keyAction(event.key, target.tagName, target.type);
  if (!action) return;
  event.preventDefault();
  player.apply(action);
  kick();
});

async function start() {
  buildChips();
  const viewport = $("viewport");
  const canvas = $("gl");
  const svg = $("scene");
  let usedWebgl = false;
  if (!params.has("svg") && webglAvailable()) {
    try {
      view = await createThreeScene({ canvas, overlay: $("overlay"), reducedMotion: reduced });
      usedWebgl = true;
    } catch (err) {
      console.warn("3D scene unavailable, using the flat version.", err);
      view = null;
    }
  }
  if (!usedWebgl) {
    canvas.hidden = true;
    svg.hidden = false;
    viewport.classList.add("flat");
    view = createSvgScene({ svg });
  }
  viewport.classList.remove("loading");
  document.body.dataset.renderer = view.kind;
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      view.resize();
      draw();
    }).observe(viewport);
  } else {
    window.addEventListener("resize", () => {
      view.resize();
      draw();
    });
  }
  if (params.has("play")) player.playing = true;
  kick();
}

start();
