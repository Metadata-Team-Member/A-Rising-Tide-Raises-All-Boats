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
  var KEYS = ["pour", "talk", "agree", "patch", "pick", "jet", "share", "pour2"];
  function pose(over) {
    var frame = { pour: 0, talk: 0, agree: 0, patch: 0, pick: 0, jet: 0, share: 0, pour2: 0 };
    Object.keys(over || {}).forEach(function (key) { frame[key] = over[key]; });
    return frame;
  }
  var poured = pose({ pour: 5 });
  var talking = pose({ pour: 5, talk: 1 });
  var agreed = pose({ pour: 5, talk: 1, agree: 1 });
  var patched = pose({ pour: 5, talk: 1, agree: 1, patch: 1 });
  var opened = pose({ pour: 5, talk: 1, agree: 1, patch: 1, pick: 1 });
  var cleared = pose({ pour: 5, talk: 1, agree: 1, patch: 1, pick: 1, jet: 1 });
  var shared = pose({ pour: 5, talk: 1, agree: 1, patch: 1, pick: 1, jet: 1, share: 1 });
  var lifted = pose({ pour: 5, talk: 1, agree: 1, patch: 1, pick: 1, jet: 1, share: 1, pour2: 5 });
  var CHAPTERS = [
    { id: "table", caption: "Five groups share an environment, but are siloed. Each boat can only rise on what resources they have available to them.", duration: 5000, from: pose(), to: pose() },
    { id: "round", caption: "The same resources are added for every group. Where access is open, the boat rises. A leak, a narrow opening and a cover block the others from using what was added.", duration: 12000, from: pose(), to: poured },
    { id: "gap", caption: "Same resources. The difference is access. Those blockers keep three boats low.", duration: 4500, from: poured, to: poured },
    { id: "talk", caption: "The boats signal each other. The rings are the conversation: what is blocking access, and who still has resources to share.", duration: 6000, from: poured, to: talking },
    { id: "agree", caption: "They agree. Clear the blockers together, then share what is already there.", duration: 4000, from: talking, to: agreed },
    { id: "patch", caption: "Divers swim down and patch the leak, so resources stop draining away.", duration: 5500, from: agreed, to: patched },
    { id: "walls", caption: "Others take the walls down with pickaxes, so the silos can open to each other.", duration: 6000, from: patched, to: opened },
    { id: "jets", caption: "Above the water, jetpacks lift the cover and the narrow opening clear.", duration: 5000, from: opened, to: cleared },
    { id: "share", caption: "With the blockers gone, the two higher levels share their resources out. Everyone meets on one level.", duration: 7000, from: cleared, to: shared },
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
  el("circle", { cx: CENTERS[0] + 62, cy: BOTTOM + 2, r: 3, fill: "#4fd1c5" }, leak);
  var patchMark = el("rect", { x: CENTERS[0] + 40, y: BOTTOM - 32, width: 14, height: 10, rx: 2, fill: "#5ad19a" });
  var neck = el("path", { fill: "none", stroke: "#f5b94a", "stroke-width": 3 });
  var lid = el("ellipse", { cx: CENTERS[3], rx: 48, ry: 9, fill: "#243656", stroke: "#f5b94a", "stroke-width": 2 });
  function diver(tool) {
    var g = el("g", {});
    el("rect", { x: -9, y: -5, width: 5, height: 8, rx: 1.5, fill: "#2aa7c9" }, g);
    el("ellipse", { cx: 1, cy: 0, rx: 8, ry: 4, fill: "#7aa7ff" }, g);
    el("circle", { cx: 9, cy: -1, r: 3.2, fill: "#e6eefb" }, g);
    if (tool === "pick") {
      var arm = el("g", { class: "pick-arm" }, g);
      el("path", { d: "M6 -2 L14 -12", stroke: "#f5b94a", "stroke-width": 2, "stroke-linecap": "round" }, arm);
      el("path", { d: "M11 -14 L18 -8", stroke: "#e6eefb", "stroke-width": 2, "stroke-linecap": "round" }, arm);
    } else el("rect", { x: 11, y: -2, width: 6, height: 4, rx: 1, fill: "#5ad19a" }, g);
    return g;
  }
  var patchDiver = diver("patch");
  var pickDivers = [0, 1, 2, 3].map(function () { return diver("pick"); });
  function jet() {
    var g = el("g", {});
    el("ellipse", { cx: 0, cy: 11, rx: 3, ry: 5, fill: "#f5b94a", class: "flame" }, g);
    el("rect", { x: -4, y: -1, width: 8, height: 10, rx: 2, fill: "#15233a", stroke: "#4fd1c5" }, g);
    el("circle", { cx: 0, cy: -5, r: 3.1, fill: "#e6eefb" }, g);
    return g;
  }
  var jets = [jet(), jet()];
  PLACES.forEach(function (place, index) {
    var text = el("text", { x: CENTERS[index], y: 454, "text-anchor": "middle", fill: "#e6eefb", "font-size": 15, "font-weight": 650 });
    text.textContent = place.label;
  });
  var stream = el("path", { fill: "none", stroke: "#4fd1c5", "stroke-linecap": "round" });
  var jug = el("g", {});
  el("rect", { x: -15, y: -26, width: 30, height: 36, rx: 7, fill: "#15233a", stroke: "#4fd1c5", "stroke-width": 2.5 }, jug);
  el("path", { d: "M15 -6 H28", stroke: "#4fd1c5", "stroke-width": 4, "stroke-linecap": "round" }, jug);
  el("rect", { x: -7, y: -34, width: 14, height: 8, rx: 2, fill: "#7aa7ff" }, jug);

  var cap = document.getElementById("cap");
  var elapsed = 0, playing = false, finished = false, capId = "";
  function render() {
    var now = atTime(elapsed);
    var scene = now.scene;
    var open = smooth(scene.pick);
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
    var ring = scene.talk * (1 - scene.agree * 0.55) * (1 - scene.patch);
    rings.forEach(function (group, index) {
      group.setAttribute("opacity", ring);
      group.setAttribute("transform", "translate(" + CENTERS[index] + " " + (surfaceY(levels[index]) - 16) + ")");
    });
    agree.setAttribute("opacity", scene.agree * (1 - Math.max(scene.patch, scene.pour2)));
    var sunk = TOP + (BOTTOM - TOP - 14) * open;
    walls.forEach(function (wall) {
      wall.setAttribute("display", open > 0.98 ? "none" : "");
      wall.setAttribute("y", sunk);
      wall.setAttribute("height", Math.max(0, BOTTOM - sunk));
    });
    leak.setAttribute("opacity", 1 - scene.patch);
    patchMark.setAttribute("opacity", scene.patch > 0.62 ? Math.min(1, (scene.patch - 0.62) / 0.25) : 0);
    var lift = scene.jet * 78;
    neck.setAttribute("opacity", 1 - scene.jet * 0.85);
    neck.setAttribute("d", "M" + (CENTERS[1] - 28) + " " + (TOP + 36 - lift) + " L" + (CENTERS[1] - 10) + " " + (TOP + 4 - lift) + " H" + (CENTERS[1] + 10) + " L" + (CENTERS[1] + 28) + " " + (TOP + 36 - lift));
    lid.setAttribute("opacity", 1 - scene.jet * 0.85);
    lid.setAttribute("cy", TOP + 4 - lift);
    patchDiver.setAttribute("opacity", scene.patch * (1 - scene.pick));
    patchDiver.setAttribute("transform", "translate(" + (CENTERS[0] + 28) + " " + (TOP + 24 + scene.patch * (BOTTOM - TOP - 70)) + ")");
    pickDivers.forEach(function (diverNode, index) {
      diverNode.setAttribute("opacity", scene.pick * (1 - scene.share));
      diverNode.setAttribute("transform", "translate(" + (LEFT + CELL * (index + 1)) + " " + (BOTTOM - 78 + (index % 2) * 16) + ")");
    });
    jets[0].setAttribute("opacity", scene.jet * (1 - scene.share));
    jets[1].setAttribute("opacity", scene.jet * (1 - scene.share));
    jets[0].setAttribute("transform", "translate(" + CENTERS[1] + " " + (TOP - 8 - scene.jet * 46) + ")");
    jets[1].setAttribute("transform", "translate(" + CENTERS[3] + " " + (TOP - 4 - scene.jet * 52) + ")");
    var second = scene.pour2 > 0.001;
    var jugNow = jugState(second ? scene.pour2 : Math.min(scene.pour, 5));
    var jugOpacity = second ? Math.min(1, scene.pour2 / 0.12) : scene.pour >= 4.98 ? 0 : 1;
    jug.setAttribute("opacity", jugOpacity);
    jug.setAttribute("transform", "translate(" + jugNow.x + " 72)");
    stream.setAttribute("opacity", jugNow.stream * jugOpacity);
    stream.setAttribute("stroke-width", 3 + jugNow.stream);
    stream.setAttribute("d", "M" + (jugNow.x + 22) + " 108 Q" + CENTERS[jugNow.index] + " 140 " + CENTERS[jugNow.index] + " 168");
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
