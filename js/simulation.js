/**
 * Harbour simulation.
 * The tide is one shared condition. Boats are participants. They do not start
 * from the same draft, and barriers — when shown and not removed — reduce how
 * much of the tide a few of them can use. Motion is deterministic: the same
 * slider position always produces the same poses.
 */

const RISE = 124;
const INITIAL_TIDE = 42;
const WAVE_LOOP = 240;
const REFLECTION =
  "When shared conditions improve, progress can extend across the whole system. Removing barriers helps ensure that more participants can rise with the tide.";

const BOATS = [
  { id: "individuals", label: "Individuals", blurb: "A small craft with a light draft, close to shore and more exposed when local limits are in place.", x: 156, y: 392, response: 0.96, limited: 0.64, draft: 5, bobAmp: 2.4, bobFreq: 1.7, phase: 0.4, variant: "dinghy", barrier: "anchor" },
  { id: "families", label: "Families", blurb: "A modest boat setting out together, starting in shallower water than the main channel.", x: 400, y: 386, response: 0.98, limited: 0.72, draft: 2, bobAmp: 2.8, bobFreq: 1.45, phase: 1.2, variant: "sail", barrier: "shoal" },
  { id: "teams", label: "Teams", blurb: "A working boat with room to manoeuvre once it is in the main channel.", x: 648, y: 380, response: 1, limited: 1, draft: 0, bobAmp: 2.2, bobFreq: 1.35, phase: 2.1, variant: "fisher", barrier: null },
  { id: "communities", label: "Communities", blurb: "A wider launch that carries many people, sometimes held for a time at the channel entrance.", x: 248, y: 308, response: 0.97, limited: 0.68, draft: 3, bobAmp: 2, bobFreq: 1.25, phase: 0.8, variant: "launch", barrier: "boom" },
  { id: "small-orgs", label: "Small organisations", blurb: "A compact working vessel berthed where the quay is not always in good repair.", x: 948, y: 388, response: 0.95, limited: 0.62, draft: 6, bobAmp: 2.1, bobFreq: 1.55, phase: 2.6, variant: "tug", barrier: "dock" },
  { id: "services", label: "Essential services", blurb: "A support vessel that stays with the harbour as conditions change.", x: 530, y: 304, response: 0.99, limited: 1, draft: 1, bobAmp: 1.8, bobFreq: 1.3, phase: 1.7, variant: "service", barrier: null },
  { id: "large-orgs", label: "Large organisations", blurb: "A heavy ship in deeper water. It is slow to settle, and it still rides the same tide.", x: 820, y: 300, response: 0.97, limited: 1, draft: 7, bobAmp: 1.5, bobFreq: 1.05, phase: 0.2, variant: "freighter", barrier: null },
];

const state = {
  tide: INITIAL_TIDE,
  showBarriers: false,
  barriersRemoved: false,
  lockedId: null,
  hoverId: null,
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const svg = document.querySelector(".harbour");
const waters = ["water-back", "water-mid", "water-near"].map((id) => document.getElementById(id));
const scrolls = ["scroll-far", "scroll-mid", "scroll-near"].map((id) => document.getElementById(id));
const crafts = BOATS.map((cfg) => ({ cfg, el: document.getElementById(`boat-${cfg.id}`) }));
const chain = document.getElementById("anchor-chain");
const boom = document.getElementById("boom-rig");

const slider = document.getElementById("conditions");
const level = document.getElementById("level-label");
const levelNum = document.getElementById("level-num");
const stageState = document.getElementById("stage-state");
const insight = document.getElementById("insight-copy");
const reflection = document.getElementById("reflection");
const status = document.getElementById("sim-status");
const barrierToggle = document.getElementById("show-barriers");
const barrierState = document.getElementById("barrier-state");
const removeBtn = document.getElementById("remove-barriers");
const removeNote = document.getElementById("remove-note");
const boatNote = document.getElementById("boat-note");
const meters = document.getElementById("meters");

function clamp(n) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function conditionLabel(tide) {
  if (tide < 16) return "Struggling";
  if (tide < 36) return "Strained";
  if (tide < 56) return "Mixed";
  if (tide < 78) return "Improving";
  return "Thriving";
}

function bandLabel(value) {
  if (value < 20) return "Quiet";
  if (value < 40) return "Limited";
  if (value < 60) return "Building";
  if (value < 80) return "Strong";
  return "Widespread";
}

function limiting() {
  return state.showBarriers && !state.barriersRemoved;
}

function indicators(tide, held) {
  const t = tide / 100;
  return [
    ["opportunity", "Opportunity", 12 + Math.pow(t, 0.92) * 84, false],
    ["wellbeing", "Wellbeing", 10 + Math.pow(t, 1.08) * 84, false],
    ["participation", "Participation", 8 + t * 82 - (held ? 12 : 0), false],
    ["capability", "Capability", 14 + Math.pow(t, 0.88) * 76, false],
    ["resilience", "Resilience", 9 + Math.pow(t, 1.02) * 86, false],
    ["access", "Access", (11 + t * 86) * (held ? 0.56 : 1), true],
  ].map(([id, label, raw, access]) => ({
    id,
    label,
    value: clamp(raw),
    band: bandLabel(clamp(raw)),
    held: access && held,
  }));
}

function insightMessage() {
  const held = limiting();
  if (state.tide >= 85 && state.barriersRemoved) return "Shared progress and targeted support can work together.";
  if (state.tide >= 85 && held) {
    return "Stronger shared conditions are creating benefits across the harbour. Existing barriers are still limiting some participants.";
  }
  if (state.tide >= 85) return "Improving the wider system can strengthen individual outcomes.";
  if (held && state.tide >= 45) return "Existing barriers are limiting some participants.";
  if (state.barriersRemoved && state.showBarriers && state.tide >= 30) {
    return "Removing barriers allows more participants to benefit from shared improvements.";
  }
  if (state.tide >= 50) return "All boats are responding to the rising tide.";
  if (state.tide >= 28) return "Different starting conditions can influence how quickly participants benefit.";
  return "Shared conditions are subdued. As they strengthen, benefits can extend across the harbour.";
}

function statusText() {
  const held = limiting();
  const names = BOATS.filter((b) => b.barrier).map((b) => b.label.toLowerCase());
  const condition = `Overall conditions are ${conditionLabel(state.tide).toLowerCase()}, at level ${Math.round(state.tide)} of 100.`;
  if (held) return `${condition} Barriers are visible and are limiting ${names.join(", ")}. Other boats still rise with the tide.`;
  if (state.showBarriers && state.barriersRemoved) {
    return `${condition} Barriers have been removed, so participants can respond more fully to the same shared conditions.`;
  }
  return `${condition} All boats are free to respond to the same tide, from different starting positions.`;
}

function renderChrome() {
  const label = conditionLabel(state.tide);
  const held = limiting();
  level.textContent = label;
  levelNum.textContent = String(Math.round(state.tide));
  stageState.textContent = label;
  slider.value = String(Math.round(state.tide));
  slider.setAttribute("aria-valuenow", String(Math.round(state.tide)));
  slider.setAttribute("aria-valuetext", `${Math.round(state.tide)} of 100, ${label}`);
  insight.textContent = insightMessage();
  reflection.hidden = state.tide < 88;
  status.textContent = statusText();
  barrierState.textContent = state.showBarriers ? "On" : "Off";
  barrierToggle.checked = state.showBarriers;
  removeBtn.disabled = !state.showBarriers || state.barriersRemoved;
  removeNote.textContent = state.barriersRemoved
    ? "Barriers are lifted. Reset the simulation to see them again."
    : "Turn on Show barriers, then remove them to compare the same tide with and without limits.";

  svg.classList.toggle("is-hidden-barriers", !state.showBarriers);
  svg.classList.toggle("is-clear", state.showBarriers && state.barriersRemoved);

  const active = BOATS.find((b) => b.id === (state.hoverId || state.lockedId));
  boatNote.textContent = active
    ? active.blurb + (held && active.barrier ? " A barrier is keeping it from rising as fully as the others." : "")
    : "Each boat is a participant. They share the harbour, and they do not start from the same place.";

  document.querySelectorAll(".legend-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.id === (state.hoverId || state.lockedId));
    btn.setAttribute("aria-pressed", String(btn.dataset.id === state.lockedId));
  });
  crafts.forEach(({ cfg, el }) => {
    if (!el) return;
    el.classList.toggle("is-active", cfg.id === (state.hoverId || state.lockedId));
  });

  meters.innerHTML = indicators(state.tide, held)
    .map(
      (item) => `<li class="meter">
        <span class="meter-label">${item.label}</span>
        <span class="meter-track"><span class="meter-fill${item.held ? " is-held" : ""}" style="width:${item.value}%"></span></span>
        <span class="meter-band">${item.band}</span>
      </li>`,
    )
    .join("");
}

let displayed = INITIAL_TIDE;

function pose(now) {
  const reduce = reduceMotion.matches;
  if (reduce) displayed = state.tide;
  else displayed += (state.tide - displayed) * 0.085;
  if (Math.abs(state.tide - displayed) < 0.05) displayed = state.tide;

  const t = displayed / 100;
  document.documentElement.style.setProperty("--tide", t.toFixed(4));
  document.documentElement.style.setProperty("--tide-pct", `${displayed.toFixed(1)}%`);

  const drop = (1 - t) * RISE;
  const dropText = `translate(0 ${drop.toFixed(2)})`;
  waters.forEach((group) => group && group.setAttribute("transform", dropText));

  if (!reduce) {
    const far = -((now * 0.02) % WAVE_LOOP);
    const mid = -((now * 0.032) % 188);
    if (scrolls[0]) scrolls[0].setAttribute("transform", `translate(${far.toFixed(2)} 0)`);
    if (scrolls[1]) scrolls[1].setAttribute("transform", `translate(${mid.toFixed(2)} 0)`);
    if (scrolls[2]) scrolls[2].setAttribute("transform", `translate(${(far * 1.25).toFixed(2)} 0)`);
  }

  const held = limiting();
  const time = now / 1000;
  let anchorX = 156;
  let anchorY = 400;
  crafts.forEach(({ cfg, el }) => {
    if (!el) return;
    const response = held && cfg.barrier ? cfg.limited : cfg.response;
    const bob = reduce ? 0 : Math.sin(time * cfg.bobFreq + cfg.phase) * cfg.bobAmp;
    const sway = reduce ? 0 : Math.sin(time * cfg.bobFreq * 0.42 + cfg.phase) * 1.15;
    const x = cfg.x + sway;
    const y = cfg.y + (1 - t * response) * RISE + cfg.draft + bob;
    el.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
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
  if (boom) boom.setAttribute("transform", `translate(168 ${(308 + drop).toFixed(2)})`);
}

function frame(now) {
  pose(now);
  requestAnimationFrame(frame);
}

slider.addEventListener("input", () => {
  state.tide = Number(slider.value);
  renderChrome();
});

slider.addEventListener("keydown", (event) => {
  const jump = (next) => {
    event.preventDefault();
    state.tide = Math.max(0, Math.min(100, next));
    renderChrome();
  };
  if (event.key === "PageUp") jump(state.tide + 10);
  else if (event.key === "PageDown") jump(state.tide - 10);
  else if (event.key === "Home") jump(0);
  else if (event.key === "End") jump(100);
});

barrierToggle.addEventListener("change", () => {
  state.showBarriers = barrierToggle.checked;
  renderChrome();
});

removeBtn.addEventListener("click", () => {
  if (!state.showBarriers || state.barriersRemoved) return;
  state.barriersRemoved = true;
  renderChrome();
});

document.getElementById("reset").addEventListener("click", () => {
  state.tide = INITIAL_TIDE;
  state.showBarriers = false;
  state.barriersRemoved = false;
  state.lockedId = null;
  renderChrome();
  slider.focus();
});

document.getElementById("explore").addEventListener("click", (event) => {
  const harbour = document.getElementById("harbour");
  if (reduceMotion.matches) return;
  event.preventDefault();
  harbour.scrollIntoView({ behavior: "smooth", block: "start" });
  harbour.focus({ preventScroll: true });
});

document.querySelectorAll(".legend-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.lockedId = state.lockedId === btn.dataset.id ? null : btn.dataset.id;
    renderChrome();
  });
  btn.addEventListener("mouseenter", () => {
    state.hoverId = btn.dataset.id;
    renderChrome();
  });
  btn.addEventListener("mouseleave", () => {
    state.hoverId = null;
    renderChrome();
  });
  btn.addEventListener("focus", () => {
    state.hoverId = btn.dataset.id;
    renderChrome();
  });
  btn.addEventListener("blur", () => {
    state.hoverId = null;
    renderChrome();
  });
});

renderChrome();
requestAnimationFrame(frame);
