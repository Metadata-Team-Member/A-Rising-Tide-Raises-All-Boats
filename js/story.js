(function () {
  "use strict";
  var PLACES = [
    { id: "individuals", label: "Individuals", keeps: 0.22, issue: "Leaks" },
    { id: "families", label: "Families", keeps: 0.38, issue: "Narrow neck" },
    { id: "teams", label: "Teams", keeps: 0.96, issue: null },
    { id: "communities", label: "Communities", keeps: 0.42, issue: "Covered" },
    { id: "services", label: "Services", keeps: 0.94, issue: null },
  ];
  var LEFT = 86, RIGHT = 954, TOP = 150, BOTTOM = 372;
  var CELL = (RIGHT - LEFT) / PLACES.length;
  var CENTERS = PLACES.map(function (_, i) { return LEFT + CELL * i + CELL / 2; });
  function frame(pour, connected) { return { pour: pour, connected: connected }; }
  var CHAPTERS = [
    { id: "table", caption: "Five groups share an environment, but are siloed. Each boat can only rise on what resources they have available to them.", duration: 5500, from: frame(0, 0), to: frame(0, 0) },
    { id: "round", caption: "The same resources are added for every group. Where access is open, the boat rises. A leak, a narrow opening and a cover block the others from using what was added.", duration: 14000, from: frame(0, 0), to: frame(5, 0) },
    { id: "gap", caption: "Same resources. The difference is access. Those blockers keep three boats low.", duration: 5500, from: frame(5, 0), to: frame(5, 0) },
    { id: "idea", caption: "The blockers are removed, and the silos are joined. The resources already in the environment can reach every boat.", duration: 18000, from: frame(5, 0), to: frame(5, 1) },
    { id: "together", caption: "One shared level. The boats that were blocked rise, because nothing is restricting their access anymore.", duration: 7000, from: frame(5, 1), to: frame(5, 1) },
    { id: "lesson", caption: "A rising tide raises all boats when access to the resources is not blocked. Removing those blockers is what lets every boat rise.", duration: 8000, from: frame(5, 1), to: frame(5, 1) },
  ];
  var STORY_MS = CHAPTERS.reduce(function (sum, chapter) { return sum + chapter.duration; }, 0);
  function smooth(progress) {
    var t = Math.min(1, Math.max(0, progress));
    return t * t * (3 - 2 * t);
  }
  function frameAt(chapter, progress) {
    var linear = Math.min(1, Math.max(0, progress));
    var pourT = chapter.from.pour === chapter.to.pour ? linear : smooth(linear);
    return {
      pour: chapter.from.pour + (chapter.to.pour - chapter.from.pour) * pourT,
      connected: chapter.from.connected + (chapter.to.connected - chapter.from.connected) * linear,
    };
  }
  function dividerOpen(connected) { return smooth(connected / 0.36); }
  function waterLevel(index, scene) {
    var poured = Math.min(1, Math.max(0, scene.pour - index));
    var alone = 0.07 + poured * PLACES[index].keeps * 0.9;
    return alone + (0.84 - alone) * smooth((scene.connected - 0.36) / 0.64);
  }
  function surfaceY(level) { return BOTTOM - 8 - Math.max(12, level * (BOTTOM - TOP - 28)); }
  function atTime(ms) {
    var t = Math.min(STORY_MS, Math.max(0, ms));
    var acc = 0;
    for (var i = 0; i < CHAPTERS.length; i++) {
      var chapter = CHAPTERS[i];
      if (t <= acc + chapter.duration || i === CHAPTERS.length - 1) {
        return { scene: frameAt(chapter, (t - acc) / chapter.duration), chapter: chapter, percent: (t / STORY_MS) * 100 };
      }
      acc += chapter.duration;
    }
  }
  function jugState(pour) {
    if (pour >= PLACES.length) return { x: CENTERS[4], stream: 0, index: 4 };
    var index = Math.min(4, Math.floor(pour));
    var frac = pour - Math.floor(pour);
    var x = CENTERS[index];
    if (frac < 0.2 && index > 0) x = CENTERS[index - 1] + (CENTERS[index] - CENTERS[index - 1]) * (frac / 0.2);
    var stream = 0;
    if (frac >= 0.2 && frac <= 0.82) stream = Math.min((frac - 0.2) / 0.08, (0.82 - frac) / 0.1, 1);
    return { x: x, stream: stream, index: index };
  }

  var NS = "http://www.w3.org/2000/svg";
  var svg = document.getElementById("scene");
  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }
  svg.appendChild(el("rect", { width: 1040, height: 500, fill: "#0a1320" }));
  svg.appendChild(el("ellipse", { cx: 520, cy: 400, rx: 460, ry: 28, fill: "#15233a" }));
  svg.appendChild(el("rect", { x: 70, y: 368, width: 900, height: 22, rx: 6, fill: "#1c3050" }));
  svg.appendChild(el("rect", { x: 108, y: 388, width: 16, height: 52, rx: 3, fill: "#101c30" }));
  svg.appendChild(el("rect", { x: 916, y: 388, width: 16, height: 52, rx: 3, fill: "#101c30" }));

  var columns = PLACES.map(function (_, index) {
    var x = LEFT + CELL * index + 8;
    var body = el("rect", { x: x, y: 300, width: CELL - 16, height: 70, fill: "#14606c" });
    var skin = el("rect", { x: x, y: 300, width: CELL - 16, height: 7, fill: "#4fd1c5" });
    svg.appendChild(body); svg.appendChild(skin);
    return { body: body, skin: skin };
  });
  var joined = el("g", {});
  var joinedBody = el("rect", { x: LEFT + 14, y: 200, width: RIGHT - LEFT - 28, height: 160, fill: "#14606c" });
  var joinedSkin = el("rect", { x: LEFT + 14, y: 200, width: RIGHT - LEFT - 28, height: 8, fill: "#bff6f1" });
  joined.appendChild(joinedBody); joined.appendChild(joinedSkin);
  svg.appendChild(joined);
  var spills = CENTERS.slice(0, -1).map(function () {
    var path = el("path", { fill: "none", stroke: "#9af3ec", "stroke-width": 8, "stroke-linecap": "round" });
    var dot = el("circle", { r: 4, fill: "#e8fffc", class: "flow-dot" });
    var g = el("g", {});
    g.appendChild(path); g.appendChild(dot);
    svg.appendChild(g);
    return { g: g, path: path, dot: dot };
  });
  var boats = CENTERS.map(function () {
    var g = el("g", {});
    g.appendChild(el("path", { d: "M-16 0 L-11 9 H11 L16 0 Z", fill: "#e6eefb" }));
    g.appendChild(el("path", { d: "M0 0 V-14", stroke: "#7aa7ff", "stroke-width": 2 }));
    g.appendChild(el("path", { d: "M0 -12 L10 -5 L0 -5 Z", fill: "#4fd1c5" }));
    svg.appendChild(g);
    return g;
  });
  var outer = [
    el("rect", { x: LEFT, y: TOP, width: 12, height: BOTTOM - TOP, rx: 3, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2 }),
    el("rect", { x: RIGHT - 12, y: TOP, width: 12, height: BOTTOM - TOP, rx: 3, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2 }),
    el("rect", { x: LEFT, y: BOTTOM - 8, width: RIGHT - LEFT, height: 12, rx: 3, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2 }),
  ];
  outer.forEach(function (node) { svg.appendChild(node); });
  var walls = CENTERS.slice(0, -1).map(function (_, index) {
    var node = el("rect", { x: LEFT + CELL * (index + 1) - 8, width: 16, rx: 2, fill: "#10233b", stroke: "#9ec0ff", "stroke-width": 2.5 });
    svg.appendChild(node);
    return node;
  });
  var issues = PLACES.map(function (place, index) {
    var x = CENTERS[index];
    var g = el("g", {});
    if (place.issue === "Leaks") {
      g.appendChild(el("circle", { cx: x + 46, cy: BOTTOM - 26, r: 5, fill: "#0a1320" }));
      g.appendChild(el("circle", { cx: x + 62, cy: BOTTOM + 2, r: 3, fill: "#4fd1c5" }));
      g.appendChild(el("circle", { cx: x + 70, cy: BOTTOM + 16, r: 2.2, fill: "#4fd1c5", opacity: 0.6 }));
    } else if (place.issue === "Narrow neck") {
      g.appendChild(el("path", { d: "M" + (x - 28) + " " + (TOP + 36) + " L" + (x - 10) + " " + (TOP + 4) + " H" + (x + 10) + " L" + (x + 28) + " " + (TOP + 36), fill: "none", stroke: "#f5b94a", "stroke-width": 3 }));
    } else if (place.issue === "Covered") {
      g.appendChild(el("ellipse", { cx: x, cy: TOP + 4, rx: 48, ry: 9, fill: "#243656", stroke: "#f5b94a", "stroke-width": 2 }));
    }
    svg.appendChild(g);
    return g;
  });
  PLACES.forEach(function (place, index) {
    var text = el("text", { x: CENTERS[index], y: 454, "text-anchor": "middle", fill: "#e6eefb", "font-size": 15, "font-weight": 650 });
    text.textContent = place.label;
    svg.appendChild(text);
  });
  var jug = el("g", {});
  jug.appendChild(el("rect", { x: -15, y: -26, width: 30, height: 36, rx: 7, fill: "#15233a", stroke: "#4fd1c5", "stroke-width": 2.5 }));
  jug.appendChild(el("path", { d: "M15 -6 H28", stroke: "#4fd1c5", "stroke-width": 4, "stroke-linecap": "round" }));
  jug.appendChild(el("rect", { x: -7, y: -34, width: 14, height: 8, rx: 2, fill: "#7aa7ff" }));
  var stream = el("path", { fill: "none", stroke: "#4fd1c5", "stroke-linecap": "round" });
  svg.appendChild(stream);
  svg.appendChild(jug);

  var cap = document.getElementById("cap");
  var elapsed = 0, playing = false, finished = false, capId = "";

  function render() {
    var now = atTime(elapsed);
    var scene = now.scene;
    var open = dividerOpen(scene.connected);
    var levels = PLACES.map(function (_, index) { return waterLevel(index, scene); });
    var spread = Math.max.apply(null, levels) - Math.min.apply(null, levels);
    var one = spread < 0.04 && open > 0.92;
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
    spills.forEach(function (spill, index) {
      var left = levels[index], right = levels[index + 1];
      var show = !one && open > 0.5 && Math.abs(left - right) > 0.06;
      spill.g.setAttribute("opacity", show ? Math.min(1, (open - 0.5) * 2.2) : 0);
      if (!show) return;
      var boundary = LEFT + CELL * (index + 1);
      var highLeft = left >= right;
      var yHigh = surfaceY(Math.max(left, right));
      var yLow = surfaceY(Math.min(left, right));
      var xHigh = boundary + (highLeft ? -34 : 34);
      var xLow = boundary + (highLeft ? 42 : -42);
      spill.path.setAttribute("d", "M" + xHigh + " " + (yHigh + 12) + " C " + boundary + " " + (yHigh + 36) + ", " + boundary + " " + (yLow - 8) + ", " + xLow + " " + (yLow + 8));
      spill.dot.setAttribute("cx", boundary);
      spill.dot.setAttribute("cy", (yHigh + yLow) / 2 + 8);
      spill.dot.setAttribute("class", "flow-dot" + (highLeft ? "" : " flow-left"));
    });
    boats.forEach(function (boat, index) {
      boat.setAttribute("transform", "translate(" + CENTERS[index] + " " + (surfaceY(levels[index]) + 1) + ")");
    });
    var sunk = TOP + (BOTTOM - TOP - 14) * open;
    walls.forEach(function (wall) {
      wall.setAttribute("display", open > 0.98 ? "none" : "");
      wall.setAttribute("y", sunk);
      wall.setAttribute("height", Math.max(0, BOTTOM - sunk));
    });
    issues.forEach(function (issue, index) {
      var fade = PLACES[index].issue && open < 0.92 ? 1 - open : 0;
      issue.setAttribute("opacity", fade);
      if (PLACES[index].issue === "Covered") {
        var lid = issue.querySelector("ellipse");
        if (lid) lid.setAttribute("cy", TOP + 4 - open * 28);
      }
    });
    var jugNow = jugState(scene.pour);
    var jugOpacity = scene.pour >= PLACES.length ? 1 - Math.min(1, scene.connected / 0.3) : 1;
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
