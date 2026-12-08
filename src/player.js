// Playback state and keyboard rules, with no DOM, so they can be tested.
import { chapterStarts, storyLength } from "./timeline.js";

export const SEEK_STEP = 4000;

// Decide what a key press should do. `tag` and `type` describe the focused
// element. Buttons keep their own Space/Enter, text fields keep every key,
// radio buttons keep their arrow keys. Everything else drives playback, so
// the arrow keys still work after you click Play.
export function keyAction(key, tag = "BODY", type = "") {
  const t = String(tag || "").toUpperCase();
  const kind = String(type || "").toLowerCase();
  if (t === "TEXTAREA" || t === "SELECT") return null;
  if (t === "INPUT" && !["range", "radio", "checkbox", "button"].includes(kind)) return null;
  const radio = t === "INPUT" && (kind === "radio" || kind === "checkbox");
  switch (key) {
    case " ":
    case "Spacebar":
      return t === "BUTTON" || radio ? null : "toggle";
    case "k":
    case "K":
      return "toggle";
    case "ArrowRight":
      return radio ? null : "forward";
    case "ArrowLeft":
      return radio ? null : "back";
    case "Home":
      return radio ? null : "start";
    case "End":
      return radio ? null : "end";
    case "PageDown":
    case "]":
      return "next";
    case "PageUp":
    case "[":
      return "previous";
    default:
      return null;
  }
}

export function createPlayer(mode = "clear") {
  const player = {
    mode,
    elapsed: 0,
    playing: false,
    get total() {
      return storyLength(player.mode);
    },
    get finished() {
      return player.elapsed >= player.total;
    },
    seek(ms) {
      player.elapsed = Math.max(0, Math.min(player.total, ms));
      if (player.finished) player.playing = false;
      return player.elapsed;
    },
    step(dt) {
      if (player.playing) player.seek(player.elapsed + Math.max(0, dt));
      return player.elapsed;
    },
    toggle() {
      if (player.finished) {
        player.elapsed = 0;
        player.playing = true;
      } else {
        player.playing = !player.playing;
      }
      return player.playing;
    },
    restart() {
      player.elapsed = 0;
      player.playing = true;
    },
    chapterIndex() {
      const starts = chapterStarts(player.mode);
      let index = 0;
      for (let i = 0; i < starts.length; i++) if (player.elapsed >= starts[i]) index = i;
      return index;
    },
    jump(index) {
      const starts = chapterStarts(player.mode);
      const i = Math.max(0, Math.min(starts.length - 1, index));
      player.seek(starts[i]);
      return i;
    },
    setMode(next) {
      if (next === player.mode) return;
      const index = player.chapterIndex();
      player.mode = next;
      // Shared opening chapters keep their place; later ones restart at the fork.
      const starts = chapterStarts(next);
      player.seek(index < 3 ? player.elapsed : starts[3]);
    },
    apply(action) {
      switch (action) {
        case "toggle":
          return player.toggle();
        case "forward":
          return player.seek(player.elapsed + SEEK_STEP);
        case "back":
          return player.seek(player.elapsed - SEEK_STEP);
        case "start":
          return player.seek(0);
        case "end":
          return player.seek(player.total);
        case "next":
          return player.jump(player.chapterIndex() + 1);
        case "previous": {
          const starts = chapterStarts(player.mode);
          const i = player.chapterIndex();
          // Like a music player: first go to the start of this chapter.
          return player.elapsed - starts[i] > 1500 ? player.jump(i) : player.jump(i - 1);
        }
        default:
          return null;
      }
    },
  };
  return player;
}
