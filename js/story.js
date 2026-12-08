/**
 * A Rising Tide Raises All Boats — storyboard.
 * Press play. The tide rises once without group support, then the same tide
 * is shown again after support clears what was holding some boats back.
 */
(function () {
  "use strict";

  const RISE = 124;
  const WAVE_LOOP = 240;

  const BOATS = [
    { id: "individuals", label: "Individuals", x: 156, y: 392, response: 0.96, limited: 0.64, draft: 5, bobAmp: 2.4, bobFreq: 1.7, phase: 0.4, barrier: "anchor" },
    { id: "families", label: "Families", x: 400, y: 386, response: 0.98, limited: 0.72, draft: 2, bobAmp: 2.8, bobFreq: 1.45, phase: 1.2, barrier: "shoal" },
    { id: "teams", label: "Teams", x: 648, y: 380, response: 1, limited: 1, draft: 0, bobAmp: 2.2, bobFreq: 1.35, phase: 2.1, barrier: null },
    { id: "communities", label: "Communities", x: 248, y: 308, response: 0.97, limited: 0.68, draft: 3, bobAmp: 2, bobFreq: 1.25, phase: 0.8, barrier: "boom" },
    { id: "small-orgs", label: "Small organisations", x: 948, y: 388, response: 0.95, limited: 0.62, draft: 6, bobAmp: 2.1, bobFreq: 1.55, phase: 2.6, barrier: "dock" },
    { id: "services", label: "Essential services", x: 530, y: 304, response: 0.99, limited: 1, draft: 1, bobAmp: 1.8, bobFreq: 1.3, phase: 1.7, barrier: null },
    { id: "large-orgs", label: "Large organisations", x: 820, y: 300, response: 0.97, limited: 1, draft: 7, bobAmp: 1.5, bobFreq: 1.05, phase: 0.2, barrier: null },
  ];

  const frame = (tide, show, removed, emphasis) => ({ tide, showBarriers: show, barriersRemoved: removed, emphasis });
  const low = (tide, emphasis) => frame(tide, false, false, emphasis);
  const held = (tide, emphasis) => frame(tide, true, false, emphasis);
  const freed = (tide, emphasis) => frame(tide, true, true, emphasis);

  const CHAPTERS = [
    {
      id: "harbour",
      act: "setting",
      actLabel: "The setting",
      title: "One harbour",
      caption: "Seven boats share one harbour. They can stand for people in a community, a workplace, a service, or any system they take part in together. They do not start from the same place.",
      duration: 8000,
      from: low(34, "none"),
      to: low(42, "none"),
    },
    {
      id: "rise-alone",
      act: "without",
      actLabel: "Without group support",
      title: "The tide rises alone",
      caption: "Conditions improve, so the water rises for the whole harbour. Without group support, some boats are still held — an anchor, shallow water, a closed channel, a damaged dock. The boats already in open water rise. The others do not rise as far.",
      duration: 14000,
      from: held(42, "free"),
      to: held(88, "free"),
    },
    {
      id: "left-behind",
      act: "without",
      actLabel: "Without group support",
      title: "Who is left lower",
      caption: "Teams, essential services and large organisations are up with the tide. Individuals, families, communities and small organisations are still lower. A better tide, by itself, did not reach them fully.",
      duration: 10000,
      from: held(88, "held"),
      to: held(88, "held"),
    },
    {
      id: "support",
      act: "with",
      actLabel: "With group support",
      title: "Support arrives",
      caption: "Group support is not a higher tide. It is people clearing what was holding others back — lifting the anchor, opening the channel, marking the shallow water, repairing the dock.",
      duration: 12000,
      from: held(88, "held"),
      to: freed(94, "held"),
    },
    {
      id: "together",
      act: "with",
      actLabel: "With group support",
      title: "The same tide, shared",
      caption: "The harbour has not become a different place, and the improvement is the same one. With support, the boats that were held now rise with the others. They still did not start equal. They are no longer stuck.",
      duration: 11000,
      from: freed(94, "all"),
      to: freed(100, "all"),
    },
    {
      id: "lesson",
      act: "lesson",
      actLabel: "The lesson",
      title: "What to remember",
      caption: "A rising tide raises the boats that are free to move. Group support is what raises the rest. Shared conditions help. They do not, by themselves, remove what is holding people back.",
      duration: 9000,
      from: freed(100, "all"),
      to: freed(100, "all"),
    },
  ];

  const LESSON = "A rising tide raises the boats that are free to move. Group support is what raises the rest.";

  const $ = (id) => document.getElementById(id);
  const svg = document.querySelector(".harbour");
  const waters = ["water-back", "water-mid", "water-near"].map((id) => document.getElementById(id));
  const scrolls = ["scroll-far", "scroll-mid", "scroll-near"].map((id) => document.getElementById(id));
  const crafts = BOATS.map((cfg) => ({ cfg, el: document.getElementById("boat-" + cfg.id) }));
  const chain = document.getElementById("anchor-chain");
  const boom = document.getElementById("boom-rig");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let index = 0;
  let progress = 0;
  let playing = false;
  let finished = false;
  let displayed = 34;

  function smooth(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function frameAt(chapter, amount) {
    const t = smooth(amount);
    const barriersRemoved = chapter.to.barriersRemoved && (chapter.from.barriersRemoved || amount >= 0.38);
    return {
      tide: chapter.from.tide + (chapter.to.tide - chapter.from.tide) * t,
      showBarriers: chapter.to.showBarriers,
      barriersRemoved: barriersRemoved,
      emphasis: chapter.to.emphasis,
    };
  }

  function storyPercent() {
    const total = CHAPTERS.reduce((sum, chapter) => sum + chapter.duration, 0);
    const done = CHAPTERS.slice(0, index).reduce((sum, chapter) => sum + chapter.duration, 0);
    return Math.min(100, ((done + CHAPTERS[index].duration * progress) / total) * 100);
  }

  function emphasised(cfg, emphasis) {
    if (emphasis === "all") return true;
    if (emphasis === "held") return cfg.barrier !== null;
    if (emphasis === "free") return cfg.barrier === null;
    return false;
  }

  function renderChrome() {
    const chapter = CHAPTERS[index];
    const scene = frameAt(chapter, progress);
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
    svg.classList.toggle("is-hidden-barriers", !scene.showBarriers);
    svg.classList.toggle("is-clear", scene.showBarriers && scene.barriersRemoved);
    document.querySelectorAll(".chapter").forEach((button, i) => {
      button.classList.toggle("is-current", i === index);
      button.classList.toggle("is-done", i < index);
      if (i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    document.querySelectorAll(".cast p").forEach((row) => {
      row.classList.toggle("is-lit", row.dataset.emphasis === scene.emphasis);
    });
    crafts.forEach(({ cfg, el }) => {
      if (el) el.classList.toggle("is-active", emphasised(cfg, scene.emphasis));
    });
    const status = chapter.actLabel + ". " + chapter.title + ". " + chapter.caption;
    if ($("status").textContent !== status) $("status").textContent = status;
  }

  function pose(now) {
    const scene = frameAt(CHAPTERS[index], progress);
    const reduce = reduceMotion.matches;
    if (reduce) displayed = scene.tide;
    else displayed += (scene.tide - displayed) * 0.085;
    if (Math.abs(scene.tide - displayed) < 0.05) displayed = scene.tide;
    const t = displayed / 100;
    document.documentElement.style.setProperty("--tide", t.toFixed(4));
    const drop = (1 - t) * RISE;
    waters.forEach((group) => group && group.setAttribute("transform", "translate(0 " + drop.toFixed(2) + ")"));
    if (!reduce) {
      const far = -((now * 0.02) % WAVE_LOOP);
      const mid = -((now * 0.032) % 188);
      if (scrolls[0]) scrolls[0].setAttribute("transform", "translate(" + far.toFixed(2) + " 0)");
      if (scrolls[1]) scrolls[1].setAttribute("transform", "translate(" + mid.toFixed(2) + " 0)");
      if (scrolls[2]) scrolls[2].setAttribute("transform", "translate(" + (far * 1.25).toFixed(2) + " 0)");
    }
    const limiting = scene.showBarriers && !scene.barriersRemoved;
    const time = now / 1000;
    let anchorX = 156;
    let anchorY = 400;
    crafts.forEach(({ cfg, el }) => {
      if (!el) return;
      const response = limiting && cfg.barrier ? cfg.limited : cfg.response;
      const bob = reduce ? 0 : Math.sin(time * cfg.bobFreq + cfg.phase) * cfg.bobAmp;
      const sway = reduce ? 0 : Math.sin(time * cfg.bobFreq * 0.42 + cfg.phase) * 1.15;
      const x = cfg.x + sway;
      const y = cfg.y + (1 - t * response) * RISE + cfg.draft + bob;
      el.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")");
      if (cfg.id === "individuals") {
        anchorX = x;
        anchorY = y;
      }
    });
    if (chain) {
      chain.setAttribute("x1", anchorX.toFixed(2));
      chain.setAttribute("y1", (anchorY + 10).toFixed(2));
      chain.setAttribute("x2", "170");
      chain.setAttribute("y2", "598");
    }
    if (boom) boom.setAttribute("transform", "translate(168 " + (308 + drop).toFixed(2) + ")");
  }

  function jump(next, autoplay) {
    index = Math.max(0, Math.min(CHAPTERS.length - 1, next));
    progress = 0;
    finished = false;
    if (autoplay) playing = true;
    renderChrome();
  }

  function toggle() {
    if (finished || (index === CHAPTERS.length - 1 && progress >= 1)) {
      jump(0, true);
      return;
    }
    playing = !playing;
    renderChrome();
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(80, now - last);
    last = now;
    if (playing && !finished) {
      const chapter = CHAPTERS[index];
      progress += dt / chapter.duration;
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
      renderChrome();
    }
    pose(now);
    requestAnimationFrame(tick);
  }

  function buildBoard() {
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
  }

  $("play").addEventListener("click", toggle);
  $("restart").addEventListener("click", () => jump(0, true));
  $("again").addEventListener("click", () => jump(0, true));
  $("lesson-copy").textContent = LESSON;

  document.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (event.key === " ") {
      event.preventDefault();
      toggle();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      jump(index + 1, playing);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      jump(index - 1, playing);
    }
  });

  buildBoard();
  renderChrome();
  requestAnimationFrame(tick);
})();
