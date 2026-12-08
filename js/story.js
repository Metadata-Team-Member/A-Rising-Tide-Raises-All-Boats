(function () {
  "use strict";
  const PLACES = [
    { id: "individuals", label: "Individuals", keeps: 0.26, issue: "Leaks" },
    { id: "families", label: "Families", keeps: 0.4, issue: "Narrow neck" },
    { id: "teams", label: "Teams", keeps: 0.96, issue: null },
    { id: "communities", label: "Communities", keeps: 0.46, issue: "Covered" },
    { id: "services", label: "Services", keeps: 0.94, issue: null },
  ];
  const XS = [120, 320, 520, 720, 920];
  const frame = (pour, connected, emphasis) => ({ pour, connected, emphasis });
  const CHAPTERS = [
    { id: "table", act: "setting", actLabel: "The table", title: "Five containers", caption: "Five groups share one table. Each has its own container, and a small boat sitting in it. Nothing has been added yet, so every boat is low.", duration: 7000, from: frame(0, 0, "none"), to: frame(0, 0, "none") },
    { id: "round", act: "without", actLabel: "Separate improvements", title: "The same resources, one by one", caption: "A jug goes around the table and pours the same resources into every container. Open containers fill, and those boats rise. A leak, a narrow neck and a cover mean the other three keep much less — even though they were served the same.", duration: 16000, from: frame(0, 0, "open"), to: frame(5, 0, "open") },
    { id: "gap", act: "without", actLabel: "Separate improvements", title: "The difference", caption: "Teams and services are up. Individuals, families and communities are still low. Adding resources one container at a time did not lift everyone.", duration: 8000, from: frame(5, 0, "held"), to: frame(5, 0, "held") },
    { id: "idea", act: "with", actLabel: "One shared improvement", title: "Join the table", caption: "Then the idea: stop improving each container on its own. Close the leak, take the cover off, open the neck, and join the containers. The resources already on the table can reach every boat.", duration: 12000, from: frame(5, 0, "held"), to: frame(5, 1, "held") },
    { id: "together", act: "with", actLabel: "One shared improvement", title: "Coming together", caption: "The levels meet. The boats that were stuck rise to the others. It was not a bigger jug. It was making what had already been added work for the whole table.", duration: 8000, from: frame(5, 1, "all"), to: frame(5, 1, "all") },
    { id: "lesson", act: "lesson", actLabel: "The lesson", title: "What to remember", caption: "A rising tide raises every boat only when each boat can use it. Separate improvements leave gaps. A shared improvement brings the table together.", duration: 8000, from: frame(5, 1, "all"), to: frame(5, 1, "all") },
  ];
  const LESSON = "Separate improvements leave some boats low. A shared improvement lets the resources already on the table raise every one of them.";

  function smooth(progress) {
    const t = Math.min(1, Math.max(0, progress));
    return t * t * (3 - 2 * t);
  }
  function frameAt(chapter, progress) {
    const t = smooth(progress);
    return {
      pour: chapter.from.pour + (chapter.to.pour - chapter.from.pour) * t,
      connected: chapter.from.connected + (chapter.to.connected - chapter.from.connected) * t,
      emphasis: chapter.to.emphasis,
    };
  }
  function waterLevel(index, scene) {
    const poured = Math.min(1, Math.max(0, scene.pour - index));
    const alone = 0.08 + poured * PLACES[index].keeps * 0.9;
    return alone * (1 - scene.connected) + 0.86 * scene.connected;
  }
  function jugState(pour) {
    if (pour >= PLACES.length) return { x: XS[XS.length - 1], pouring: false, index: XS.length - 1 };
    const index = Math.min(XS.length - 1, Math.floor(pour));
    const frac = pour - Math.floor(pour);
    const pouring = frac >= 0.22 && frac <= 0.8;
    let x = XS[index];
    if (frac < 0.22 && index > 0) x = XS[index - 1] + (XS[index] - XS[index - 1]) * (frac / 0.22);
    return { x, pouring, index };
  }
  function lit(issue, emphasis) {
    if (emphasis === "all") return true;
    if (emphasis === "held") return issue !== null;
    if (emphasis === "open") return issue === null;
    return false;
  }

  const svg = document.getElementById("scene");
  const NS = "http://www.w3.org/2000/svg";
  function el(name, attrs) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }
  svg.appendChild(el("rect", { width: "1040", height: "560", fill: "#0a1320" }));
  svg.appendChild(el("ellipse", { cx: "520", cy: "430", rx: "470", ry: "36", fill: "#15233a" }));
  svg.appendChild(el("rect", { x: "60", y: "392", width: "920", height: "28", rx: "8", fill: "#1c3050" }));
  svg.appendChild(el("rect", { x: "90", y: "418", width: "18", height: "70", rx: "4", fill: "#101c30" }));
  svg.appendChild(el("rect", { x: "932", y: "418", width: "18", height: "70", rx: "4", fill: "#101c30" }));
  const channel = el("g", { opacity: "0" });
  channel.appendChild(el("rect", { x: "78", y: "198", width: "884", height: "18", rx: "9", fill: "#1a6d78" }));
  channel.appendChild(el("rect", { x: "86", y: "202", width: "868", height: "10", rx: "5", fill: "#4fd1c5", opacity: "0.9" }));
  svg.appendChild(channel);

  const nodes = PLACES.map((place, index) => {
    const x = XS[index];
    const g = el("g", {});
    const ring = el("rect", { x: x - 70, y: 152, width: 140, height: 250, rx: 28, fill: "none", stroke: "#f5b94a", "stroke-width": 3, opacity: 0 });
    const clip = el("clipPath", { id: "clip-" + place.id });
    clip.appendChild(el("rect", { x: x - 48, y: 176, width: 96, height: 208, rx: 16 }));
    const defs = el("defs", {});
    defs.appendChild(clip);
    const glass = el("rect", { x: x - 52, y: 168, width: 104, height: 224, rx: 22, fill: "#0e1c30", stroke: "#7aa7ff", "stroke-width": 2.5 });
    const water = el("rect", { x: x - 48, y: 360, width: 96, height: 20, fill: "#14606c", "clip-path": "url(#clip-" + place.id + ")" });
    const skin = el("rect", { x: x - 48, y: 360, width: 96, height: 8, fill: "#4fd1c5", "clip-path": "url(#clip-" + place.id + ")" });
    const boat = el("g", {});
    boat.innerHTML = '<path d="M-18 0 L-12 10 H12 L18 0 Z" fill="#e6eefb"/><path d="M0 0 V-16" stroke="#7aa7ff" stroke-width="2"/><path d="M0 -14 L11 -6 L0 -6 Z" fill="#4fd1c5"/>';
    const leak = el("g", {});
    leak.innerHTML = '<circle cx="' + (x + 36) + '" cy="364" r="5" fill="#0a1320"/><circle cx="' + (x + 48) + '" cy="384" r="3" fill="#4fd1c5"/><circle cx="' + (x + 54) + '" cy="402" r="2.4" fill="#4fd1c5" opacity="0.55"/>';
    const neck = el("path", { d: "M" + (x - 22) + " 196 L" + (x - 8) + " 176 H" + (x + 8) + " L" + (x + 22) + " 196", fill: "none", stroke: "#f5b94a", "stroke-width": 3 });
    const lid = el("ellipse", { cx: x, cy: 174, rx: 46, ry: 10, fill: "#243656", stroke: "#f5b94a", "stroke-width": 2 });
    const name = el("text", { x: x, y: 456, "text-anchor": "middle", fill: "#e6eefb", "font-size": 15, "font-weight": 700 });
    name.textContent = place.label;
    const tag = el("text", { x: x, y: 478, "text-anchor": "middle", "font-size": 12, "font-weight": 650 });
    const stream = el("path", { d: "M" + (x - 8) + " 118 Q" + x + " 150 " + (x + 4) + " 188", fill: "none", stroke: "#4fd1c5", "stroke-width": 4, "stroke-linecap": "round", opacity: 0 });
    [defs, ring, glass, water, skin, boat, leak, neck, lid, stream, name, tag].forEach((node) => g.appendChild(node));
    svg.appendChild(g);
    return { place, water, skin, boat, leak, neck, lid, tag, ring, stream };
  });

  const jug = el("g", {});
  jug.innerHTML = '<rect x="-16" y="-28" width="32" height="40" rx="8" fill="#15233a" stroke="#4fd1c5" stroke-width="2.5"/><path d="M16 -8 H30" stroke="#4fd1c5" stroke-width="4" stroke-linecap="round"/><rect x="-8" y="-36" width="16" height="8" rx="2" fill="#7aa7ff"/>';
  svg.appendChild(jug);

  const $ = (id) => document.getElementById(id);
  let index = 0;
  let progress = 0;
  let playing = false;
  let finished = false;

  function storyPercent() {
    const total = CHAPTERS.reduce((sum, chapter) => sum + chapter.duration, 0);
    const done = CHAPTERS.slice(0, index).reduce((sum, chapter) => sum + chapter.duration, 0);
    return Math.min(100, ((done + CHAPTERS[index].duration * progress) / total) * 100);
  }

  function render() {
    const chapter = CHAPTERS[index];
    const scene = frameAt(chapter, progress);
    const jugNow = jugState(scene.pour);
    channel.setAttribute("opacity", String(scene.connected));
    jug.setAttribute("transform", "translate(" + jugNow.x + " 78)");
    nodes.forEach((node, i) => {
      const level = waterLevel(i, scene);
      const waterH = Math.max(8, level * 208);
      const waterY = 384 - waterH;
      node.water.setAttribute("y", String(waterY));
      node.water.setAttribute("height", String(waterH + 8));
      node.skin.setAttribute("y", String(waterY));
      node.boat.setAttribute("transform", "translate(" + XS[i] + " " + (waterY + 2) + ")");
      const issue = node.place.issue;
      node.leak.setAttribute("opacity", issue === "Leaks" ? String(1 - scene.connected) : "0");
      node.neck.setAttribute("opacity", issue === "Narrow neck" ? String(1 - scene.connected * 0.85) : "0");
      node.lid.setAttribute("opacity", issue === "Covered" ? String(1 - scene.connected) : "0");
      node.ring.setAttribute("opacity", lit(issue, scene.emphasis) ? "1" : "0");
      node.stream.setAttribute("opacity", jugNow.pouring && jugNow.index === i ? "1" : "0");
      const joined = scene.connected > 0.55;
      node.tag.textContent = joined ? "Joined" : issue || "Open";
      node.tag.setAttribute("fill", joined || !issue ? "#5ad19a" : "#f5b94a");
    });
    const pct = storyPercent();
    $("act-label").textContent = chapter.actLabel;
    $("chapter-count").textContent = "Chapter " + (index + 1) + " of " + CHAPTERS.length;
    $("cap-title").textContent = chapter.title;
    $("cap-body").textContent = chapter.caption;
    $("scrub").setAttribute("aria-valuenow", String(Math.round(pct)));
    $("scrub-fill").style.width = pct + "%";
    $("play-label").textContent = finished ? "Play again" : playing ? "Pause" : "Play";
    $("play").setAttribute("aria-pressed", String(playing));
    $("lesson").hidden = !finished;
    document.querySelectorAll(".chapter").forEach((button, i) => {
      button.classList.toggle("is-current", i === index);
      button.classList.toggle("is-done", i < index);
      if (i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    document.querySelector('[data-emphasis="open"]').classList.toggle("is-lit", scene.emphasis === "open");
    document.querySelector('[data-emphasis="held"]').classList.toggle("is-lit", scene.emphasis === "held");
    const status = chapter.actLabel + ". " + chapter.title + ". " + chapter.caption;
    if ($("status").textContent !== status) $("status").textContent = status;
  }

  function jump(next, autoplay) {
    index = Math.max(0, Math.min(CHAPTERS.length - 1, next));
    progress = 0;
    finished = false;
    if (autoplay) playing = true;
    render();
  }
  function toggle() {
    if (finished || (index === CHAPTERS.length - 1 && progress >= 1)) {
      jump(0, true);
      return;
    }
    playing = !playing;
    render();
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(80, now - last);
    last = now;
    if (playing && !finished) {
      progress += dt / CHAPTERS[index].duration;
      if (progress >= 1) {
        if (index >= CHAPTERS.length - 1) {
          progress = 1;
          playing = false;
          finished = true;
        } else {
          index += 1;
          progress = 0;
        }
      }
      render();
    }
    requestAnimationFrame(tick);
  }

  const list = $("board");
  CHAPTERS.forEach((chapter, i) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chapter act-" + chapter.act;
    button.innerHTML = '<span class="ch-act"></span><span class="ch-title"></span>';
    button.querySelector(".ch-act").textContent = chapter.actLabel;
    button.querySelector(".ch-title").textContent = i + 1 + ". " + chapter.title;
    button.addEventListener("click", () => jump(i, true));
    item.appendChild(button);
    list.appendChild(item);
  });

  $("play").addEventListener("click", toggle);
  $("restart").addEventListener("click", () => jump(0, true));
  $("again").addEventListener("click", () => jump(0, true));
  $("lesson-copy").textContent = LESSON;
  document.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (event.key === " ") { event.preventDefault(); toggle(); }
    else if (event.key === "ArrowRight") { event.preventDefault(); jump(index + 1, playing); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); jump(index - 1, playing); }
  });
  render();
  requestAnimationFrame(tick);
})();
