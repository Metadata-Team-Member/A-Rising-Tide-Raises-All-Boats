(function () {
  "use strict";
  var PLACES = [
    { label: "Individuals", keeps: 0.22, issue: "Leaks" },
    { label: "Families", keeps: 0.38, issue: "Narrow neck" },
    { label: "Teams", keeps: 0.96, issue: null },
    { label: "Communities", keeps: 0.42, issue: "Covered" },
    { label: "Services", keeps: 0.94, issue: null },
  ];
  var LEFT = 86, RIGHT = 954, TOP = 150, BOTTOM = 372;
  var CELL = (RIGHT - LEFT) / 5;
  var CENTERS = [0, 1, 2, 3, 4].map(function (i) { return LEFT + CELL * i + CELL / 2; });
  var KEYS = ["pour", "talk", "agree", "crew", "share", "pour2"];
  function pose(over) {
    var frame = { pour: 0, talk: 0, agree: 0, crew: 0, share: 0, pour2: 0 };
    Object.keys(over || {}).forEach(function (key) { frame[key] = over[key]; });
    return frame;
  }
  var poured = pose({ pour: 5 });
  var talking = pose({ pour: 5, talk: 1 });
  var agreed = pose({ pour: 5, talk: 1, agree: 1 });
  var departed = pose({ pour: 5, talk: 1, agree: 1, crew: 0.34 });
  var worked = pose({ pour: 5, talk: 1, agree: 1, crew: 0.74 });
  var home = pose({ pour: 5, talk: 1, agree: 1, crew: 1 });
  var shared = pose({ pour: 5, talk: 1, agree: 1, crew: 1, share: 1 });
  var lifted = pose({ pour: 5, talk: 1, agree: 1, crew: 1, share: 1, pour2: 5 });
  var CHAPTERS = [
    { id: "table", caption: "Five groups share an environment, but are siloed. Each boat can only rise on what resources they have available to them.", duration: 5000, from: pose(), to: pose() },
    { id: "round", caption: "The same resources are added for every group. Where access is open, the boat rises. A leak, a narrow opening and a cover block the others from using what was added.", duration: 12000, from: pose(), to: poured },
    { id: "gap", caption: "Same resources. The difference is access. Those blockers keep three boats low.", duration: 4500, from: poured, to: poured },
    { id: "talk", caption: "The boats signal each other. The rings are the conversation: what is blocking access, and who still has resources to share.", duration: 6000, from: poured, to: talking },
    { id: "agree", caption: "They agree. Clear the blockers together, then share what is already there.", duration: 4000, from: talking, to: agreed },
    { id: "depart", caption: "Each boat sends its own people. Divers head for the leak and the walls beside them. Jetpacks lift toward the blockers.", duration: 7000, from: agreed, to: departed },
    { id: "work", caption: "They work together. The leak is patched, the walls are taken down, and the cover and the narrow opening are lifted clear.", duration: 9000, from: departed, to: worked },
    { id: "return", caption: "With the blockers gone, they swim and fly back to their own boats, and disappear.", duration: 6500, from: worked, to: home },
    { id: "share", caption: "With the blockers gone, the two higher levels share their resources out. Everyone meets on one level.", duration: 7000, from: home, to: shared },
    { id: "again", caption: "The same resources come around again. This time every boat rises together.", duration: 9000, from: shared, to: lifted },
    { id: "lesson", caption: "A rising tide raises all boats when the blockers are cleared first. Then what is added reaches everyone at the same time.", duration: 7000, from: lifted, to: lifted },
  ];
  var STORY_MS = CHAPTERS.reduce(function (sum, chapter) { return sum + chapter.duration; }, 0);
  function smooth(progress) { var t = Math.min(1, Math.max(0, progress)); return t * t * (3 - 2 * t); }
  function frameAt(chapter, progress) {
    var linear = Math.min(1, Math.max(0, progress));
    var next = pose(chapter.from);
    KEYS.forEach(function (key) {
      var from = chapter.from[key], to = chapter.to[key];
      var t = (key === "pour" || key === "pour2") && from !== to ? smooth(linear) : linear;
      next[key] = from + (to - from) * t;
    });
    return next;
  }
  function alone(index, pour) { return 0.07 + Math.min(1, Math.max(0, pour - index)) * PLACES[index].keeps * 0.9; }
  var EVEN = [0, 1, 2, 3, 4].reduce(function (sum, index) { return sum + alone(index, 5); }, 0) / 5;
  function waterLevel(index, scene) {
    var held = alone(index, scene.pour);
    return Math.min(0.96, held + (EVEN - held) * smooth(scene.share) + (scene.pour2 / 5) * 0.32);
  }
  function surfaceY(level) { return BOTTOM - 8 - Math.max(12, level * (BOTTOM - TOP - 28)); }
  function crewMotion(crew) {
    var t = Math.min(1, Math.max(0, crew));
    if (t <= 0.001) return { go: 0, fade: 0, work: 0, phase: "wait" };
    if (t < 0.34) {
      var leave = t / 0.34;
      return { go: smooth(leave), fade: Math.min(1, leave * 5), work: 0, phase: "out" };
    }
    if (t < 0.74) return { go: 1, fade: 1, work: (t - 0.34) / 0.4, phase: "work" };
    var back = (t - 0.74) / 0.26;
    return { go: 1 - smooth(back), fade: 1 - smooth(Math.max(0, (back - 0.78) / 0.22)), work: 1, phase: "back" };
  }
  function jobTarget(job, lift) {
    if (job.kind === "leak") return { x: CENTERS[0] + 22, y: BOTTOM - 42, face: 1 };
    if (job.kind === "jet") return { x: CENTERS[job.from], y: TOP - 10 - lift, face: 1 };
    var wallX = LEFT + CELL * (job.wall + 1);
    var y = BOTTOM - 84 - (job.yOff || 0);
    if (job.side === "left") return { x: wallX - 28, y: y, face: 1 };
    return { x: wallX + 28, y: y, face: -1 };
  }
  function atTime(ms) {
    var t = Math.min(STORY_MS, Math.max(0, ms)), acc = 0;
    for (var i = 0; i < CHAPTERS.length; i++) {
      if (t <= acc + CHAPTERS[i].duration || i === CHAPTERS.length - 1) {
        return { scene: frameAt(CHAPTERS[i], (t - acc) / CHAPTERS[i].duration), chapter: CHAPTERS[i], percent: (t / STORY_MS) * 100 };
      }
      acc += CHAPTERS[i].duration;
    }
  }
  function jugState(pour) {
    if (pour >= 5) return { x: CENTERS[4], stream: 0, index: 4 };
    var index = Math.min(4, Math.floor(Math.max(0, pour)));
    var frac = pour - Math.floor(pour);
    var x = CENTERS[index];
    if (frac < 0.2 && index > 0) x = CENTERS[index - 1] + (CENTERS[index] - CENTERS[index - 1]) * (frac / 0.2);
    var stream = frac >= 0.2 && frac <= 0.82 ? Math.min((frac - 0.2) / 0.08, (0.82 - frac) / 0.1, 1) : 0;
    return { x: x, stream: stream, index: index };
  }

  var NS = "http://www.w3.org/2000/svg";
  var svg = document.getElementById("scene");
  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    (parent || svg).appendChild(node);
    return node;
  }
  el("rect", { width: 1040, height: 500, fill: "#0a1320" });
  el("ellipse", { cx: 520, cy: 400, rx: 460, ry: 28, fill: "#15233a" });
  el("rect", { x: 70, y: 368, width: 900, height: 22, rx: 6, fill: "#1c3050" });
  el("rect", { x: 108, y: 388, width: 16, height: 52, rx: 3, fill: "#101c30" });
  el("rect", { x: 916, y: 388, width: 16, height: 52, rx: 3, fill: "#101c30" });
  var columns = PLACES.map(function (_, index) {
    var x = LEFT + CELL * index + 8;
    return { body: el("rect", { x: x, width: CELL - 16, fill: "#14606c" }), skin: el("rect", { x: x, width: CELL - 16, height: 7, fill: "#4fd1c5" }) };
  });
  var joined = el("g", {});
  var joinedBody = el("rect", { x: LEFT + 14, width: RIGHT - LEFT - 28, fill: "#14606c" }, joined);
  var joinedSkin = el("rect", { x: LEFT + 14, width: RIGHT - LEFT - 28, height: 8, fill: "#bff6f1" }, joined);
  var spills = [0, 1, 2, 3].map(function () { return el("path", { fill: "none", stroke: "#9af3ec", "stroke-width": 8, "stroke-linecap": "round" }); });
  var boats = CENTERS.map(function () {
    var g = el("g", {});
    el("path", { d: "M-16 0 L-11 9 H11 L16 0 Z", fill: "#e6eefb" }, g);
    el("path", { d: "M0 0 V-14", stroke: "#7aa7ff", "stroke-width": 2 }, g);
    el("path", { d: "M0 -12 L10 -5 L0 -5 Z", fill: "#4fd1c5" }, g);
    return g;
  });
  var rings = CENTERS.map(function () {
    var g = el("g", {});
    el("circle", { r: 7, class: "ping-ring" }, g);
    el("circle", { r: 7, class: "ping-ring delay" }, g);
    return g;
  });
  var agree = el("g", {});
  [0, 1, 2, 3].forEach(function (index) {
    el("line", { x1: CENTERS[index] + 16, x2: CENTERS[index + 1] - 16, y1: 112, y2: 112, stroke: "#f5b94a", "stroke-width": 2 }, agree);
  });
  el("circle", { cx: 520, cy: 112, r: 12, fill: "#0a1320", stroke: "#f5b94a", "stroke-width": 2.5 }, agree);
  el("path", { d: "M514 112 L518 117 L528 106", fill: "none", stroke: "#f5b94a", "stroke-width": 2.5, "stroke-linecap": "round" }, agree);
  ["L", "R"].forEach(function (side, index) {
    var x = side === "L" ? LEFT : RIGHT - 12;
    el("rect", { x: x, y: TOP, width: 12, height: BOTTOM - TOP, rx: 3, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2 });
  });
  el("rect", { x: LEFT, y: BOTTOM - 8, width: RIGHT - LEFT, height: 12, rx: 3, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2 });
  var walls = [0, 1, 2, 3].map(function (index) {
    return el("rect", { x: LEFT + CELL * (index + 1) - 8, width: 16, rx: 2, fill: "#10233b", stroke: "#9ec0ff", "stroke-width": 2.5 });
  });
  var leak = el("g", {});
  el("circle", { cx: CENTERS[0] + 46, cy: BOTTOM - 26, r: 5, fill: "#0a1320" }, leak);
  var drips = [
    el("circle", { cx: CENTERS[0] + 52, cy: BOTTOM - 16, r: 2.3, fill: "#7ee7df", class: "drip-drop" }),
    el("circle", { cx: CENTERS[0] + 58, cy: BOTTOM - 12, r: 1.8, fill: "#4fd1c5", class: "drip-drop d2" }),
    el("circle", { cx: CENTERS[0] + 48, cy: BOTTOM - 8, r: 1.5, fill: "#bff6f1", class: "drip-drop d3" }),
  ];
  var patchMark = el("rect", { x: CENTERS[0] + 40, y: BOTTOM - 32, width: 14, height: 10, rx: 2, fill: "#5ad19a" });
  var neck = el("path", { fill: "none", stroke: "#f5b94a", "stroke-width": 3 });
  var lid = el("ellipse", { cx: CENTERS[3], rx: 48, ry: 9, fill: "#243656", stroke: "#f5b94a", "stroke-width": 2 });
  var JOBS = [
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
    { kind: "wall", from: 4, wall: 3, side: "right", slot: 1, slots: 2, yOff: 28 },
  ];
  function diver(tool) {
    var g = el("g", {});
    el("rect", { x: -10, y: -6, width: 6, height: 9, rx: 1.5, fill: "#2aa7c9" }, g);
    el("ellipse", { cx: 1, cy: 0, rx: 9, ry: 4.4, fill: "#7aa7ff" }, g);
    el("circle", { cx: 10, cy: -1, r: 3.4, fill: "#e6eefb" }, g);
    el("path", { d: "M-4 4 L-12 8 M4 4 L11 9", stroke: "#d6e4ff", "stroke-width": 1.7, "stroke-linecap": "round" }, g);
    if (tool === "pick") {
      var arm = el("g", {}, g);
      arm.setAttribute("class", "pick-arm");
      el("path", { d: "M7 -2 L16 -14", stroke: "#f5b94a", "stroke-width": 2.2, "stroke-linecap": "round" }, arm);
      el("path", { d: "M12 -16 L20 -9", stroke: "#e6eefb", "stroke-width": 2.2, "stroke-linecap": "round" }, arm);
      g._arm = arm;
    } else {
      var patch = el("rect", { x: 12, y: -3, width: 7, height: 5, rx: 1, fill: "#5ad19a" }, g);
      g._arm = patch;
    }
    return g;
  }
  function jetNode() {
    var g = el("g", {});
    el("ellipse", { cx: 0, cy: 12, rx: 3.2, ry: 6, fill: "#f5b94a", class: "flame" }, g);
    el("rect", { x: -5, y: -2, width: 10, height: 12, rx: 2, fill: "#15233a", stroke: "#4fd1c5" }, g);
    el("circle", { cx: 0, cy: -7, r: 3.4, fill: "#e6eefb" }, g);
    return g;
  }
  var crewNodes = JOBS.map(function (job) { return job.kind === "jet" ? jetNode() : diver(job.kind === "leak" ? "patch" : "pick"); });
  PLACES.forEach(function (place, index) {
    var text = el("text", { x: CENTERS[index], y: 454, "text-anchor": "middle", fill: "#e6eefb", "font-size": 15, "font-weight": 650 });
    text.textContent = place.label;
  });
  var stream = el("path", { fill: "none", stroke: "#9af3ec", "stroke-width": 3.6, "stroke-linecap": "round", "stroke-dasharray": "2 7", class: "pour-stream" });
  var stream2 = el("path", { fill: "none", stroke: "#4fd1c5", "stroke-width": 2, "stroke-linecap": "round", "stroke-dasharray": "1 9", class: "pour-stream delay" });
  var splash = el("circle", { r: 3.2, fill: "#bff6f1", class: "splash" });
  var jug = el("g", {});
  el("path", { d: "M-18 6 C-20 6 -18 -8 -14 -16 C-10 -26 8 -26 12 -16 L16 -8 C24 -10 30 -4 28 4 C26 10 18 8 14 6 L12 14 C8 22 -14 22 -18 6 Z", fill: "#12304a", stroke: "#7ee7df", "stroke-width": 2.2 }, jug);
  el("path", { d: "M-12 8 C-8 14 8 14 12 6 L10 -2 C4 4 -6 4 -12 8 Z", fill: "#14606c" }, jug);
  el("path", { d: "M-10 2 H10", stroke: "#4fd1c5", "stroke-width": 2 }, jug);
  el("path", { d: "M-16 -2 C-30 0 -30 16 -14 12", fill: "none", stroke: "#7aa7ff", "stroke-width": 3.2, "stroke-linecap": "round" }, jug);
  el("rect", { x: -8, y: -30, width: 16, height: 7, rx: 2, fill: "#7aa7ff" }, jug);

  var cap = document.getElementById("cap");
  var elapsed = 0, playing = false, finished = false, capId = "";
  function render() {
    var now = atTime(elapsed);
    var scene = now.scene;
    var motion = crewMotion(scene.crew);
    var open = smooth(Math.max(0, (motion.work - 0.12) / 0.88));
    var levels = [0, 1, 2, 3, 4].map(function (index) { return waterLevel(index, scene); });
    var spread = Math.max.apply(null, levels) - Math.min.apply(null, levels);
    var one = spread < 0.045 && scene.share > 0.92;
    var yShared = surfaceY(levels[0]);
    columns.forEach(function (column, index) {
      var y = surfaceY(levels[index]);
      column.body.setAttribute("display", one ? "none" : "");
      column.skin.setAttribute("display", one ? "none" : "");
      column.body.setAttribute("y", y);
      column.body.setAttribute("height", BOTTOM - y);
      column.skin.setAttribute("y", y);
    });
    joined.setAttribute("display", one ? "" : "none");
    joinedBody.setAttribute("y", yShared);
    joinedBody.setAttribute("height", BOTTOM - yShared);
    joinedSkin.setAttribute("y", yShared);
    spills.forEach(function (path, index) {
      var left = levels[index], right = levels[index + 1];
      var show = !one && open > 0.55 && scene.share > 0.04 && Math.abs(left - right) > 0.05;
      path.setAttribute("opacity", show ? Math.min(1, scene.share * 1.4) : 0);
      if (!show) return;
      var boundary = LEFT + CELL * (index + 1);
      var highLeft = left >= right;
      var yHigh = surfaceY(Math.max(left, right)), yLow = surfaceY(Math.min(left, right));
      var xHigh = boundary + (highLeft ? -34 : 34), xLow = boundary + (highLeft ? 42 : -42);
      path.setAttribute("d", "M" + xHigh + " " + (yHigh + 12) + " C " + boundary + " " + (yHigh + 36) + ", " + boundary + " " + (yLow - 8) + ", " + xLow + " " + (yLow + 8));
    });
    boats.forEach(function (boat, index) { boat.setAttribute("transform", "translate(" + CENTERS[index] + " " + (surfaceY(levels[index]) + 1) + ")"); });
    var ring = scene.talk * (1 - scene.agree * 0.55) * (1 - Math.min(1, scene.crew * 4));
    rings.forEach(function (group, index) {
      group.setAttribute("opacity", ring);
      group.setAttribute("transform", "translate(" + CENTERS[index] + " " + (surfaceY(levels[index]) - 16) + ")");
    });
    agree.setAttribute("opacity", scene.agree * (1 - Math.max(scene.crew, scene.pour2)));
    var sunk = TOP + (BOTTOM - TOP - 14) * open;
    walls.forEach(function (wall) {
      wall.setAttribute("display", open > 0.98 ? "none" : "");
      wall.setAttribute("y", sunk);
      wall.setAttribute("height", Math.max(0, BOTTOM - sunk));
    });
    leak.setAttribute("opacity", 1 - motion.work);
    drips.forEach(function (drop) { drop.setAttribute("display", motion.work < 0.72 ? "" : "none"); });
    patchMark.setAttribute("opacity", motion.work > 0.4 ? Math.min(1, (motion.work - 0.4) / 0.3) : 0);
    var lift = Math.max(0, (motion.work - 0.15) / 0.85) * 78;
    neck.setAttribute("opacity", 1 - Math.min(1, lift / 70));
    neck.setAttribute("d", "M" + (CENTERS[1] - 28) + " " + (TOP + 36 - lift) + " L" + (CENTERS[1] - 10) + " " + (TOP + 4 - lift) + " H" + (CENTERS[1] + 10) + " L" + (CENTERS[1] + 28) + " " + (TOP + 36 - lift));
    lid.setAttribute("opacity", 1 - Math.min(1, lift / 70));
    lid.setAttribute("cy", TOP + 4 - lift);
    crewNodes.forEach(function (node, index) {
      var job = JOBS[index];
      var homeX = CENTERS[job.from] + (job.slot - (job.slots - 1) / 2) * 16;
      var homeY = surfaceY(levels[job.from]) + 8;
      var target = jobTarget(job, Math.max(0, (motion.work - 0.15) / 0.85) * 72);
      var x = homeX + (target.x - homeX) * motion.go;
      var y = homeY + (target.y - homeY) * motion.go;
      var outward = target.x >= homeX ? 1 : -1;
      var face = motion.phase === "work" ? target.face : motion.phase === "back" ? -outward : outward;
      node.setAttribute("opacity", motion.fade);
      node.setAttribute("transform", job.kind === "jet" ? "translate(" + x + " " + y + ")" : "translate(" + x + " " + y + ") scale(" + face + " 1)");
      if (node._arm) node._arm.setAttribute("class", motion.phase === "work" ? (job.kind === "leak" ? "patch-press" : "pick-arm") : "");
    });
    var second = scene.pour2 > 0.001;
    var jugNow = jugState(second ? scene.pour2 : Math.min(scene.pour, 5));
    var jugOpacity = second ? Math.min(1, scene.pour2 / 0.12) : scene.pour >= 4.98 ? 0 : 1;
    jug.setAttribute("opacity", jugOpacity);
    jug.setAttribute("transform", "translate(" + jugNow.x + " 58)");
    var pouring = jugNow.stream * jugOpacity;
    stream.setAttribute("opacity", pouring);
    stream2.setAttribute("opacity", pouring);
    splash.setAttribute("opacity", pouring);
    if (pouring > 0.02) {
      var x1 = jugNow.x + 26, y1 = 64, x2 = CENTERS[jugNow.index], y2 = TOP + 24;
      stream.setAttribute("d", "M" + x1 + " " + y1 + " C " + (x1 + 8) + " " + (y1 + 34) + ", " + (x2 - 12) + " " + ((y1 + y2) / 2) + ", " + x2 + " " + y2);
      stream2.setAttribute("d", "M" + (x1 + 2) + " " + (y1 + 2) + " C " + (x1 + 14) + " " + (y1 + 40) + ", " + (x2 + 6) + " " + ((y1 + y2) / 2 + 6) + ", " + (x2 + 3) + " " + y2);
      splash.setAttribute("cx", x2);
      splash.setAttribute("cy", y2);
    }
    if (capId !== now.chapter.id) {
      capId = now.chapter.id;
      cap.textContent = now.chapter.caption;
      cap.style.animation = "none";
      void cap.offsetWidth;
      cap.style.animation = "";
    }
    document.getElementById("scrub").setAttribute("aria-valuenow", String(Math.round(now.percent)));
    document.getElementById("scrub-fill").style.width = now.percent + "%";
    document.getElementById("play-label").textContent = finished ? "Play again" : playing ? "Pause" : "Play";
    document.getElementById("play").setAttribute("aria-pressed", String(playing));
  }
  function seek(ms) {
    elapsed = Math.max(0, Math.min(STORY_MS, ms));
    finished = elapsed >= STORY_MS;
    if (finished) playing = false;
    render();
  }
  function toggle() {
    if (finished || elapsed >= STORY_MS) { seek(0); playing = true; render(); return; }
    playing = !playing;
    render();
  }
  document.getElementById("play").addEventListener("click", toggle);
  document.getElementById("restart").addEventListener("click", function () { seek(0); playing = true; render(); });
  document.addEventListener("keydown", function (event) {
    var tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (event.key === " ") { event.preventDefault(); toggle(); }
    else if (event.key === "ArrowRight") { event.preventDefault(); seek(elapsed + 4000); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); seek(elapsed - 4000); }
  });
  var last = performance.now();
  function tick(now) {
    var dt = Math.min(48, now - last);
    last = now;
    if (playing && !finished) seek(elapsed + dt);
    requestAnimationFrame(tick);
  }
  render();
  requestAnimationFrame(tick);
})();
