// Small inline SVG icons. Shapes, not colours, carry the meaning, and inline
// SVG does not depend on which symbol fonts a locked-down PC has installed.
const svg = (body, label) =>
  `<svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"${label ? ` data-icon="${label}"` : ""}>${body}</svg>`;

export const ICONS = {
  dot: svg('<circle cx="8" cy="8" r="4.5" fill="currentColor"/>', "dot"),
  house: svg('<path d="M2.5 8 8 2.8 13.5 8V13.5h-11Z" fill="currentColor"/>', "house"),
  three: svg('<circle cx="4.5" cy="11" r="2.4" fill="currentColor"/><circle cx="11.5" cy="11" r="2.4" fill="currentColor"/><circle cx="8" cy="4.6" r="2.4" fill="currentColor"/>', "three"),
  ring: svg([0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${(8 + 5 * Math.cos((i * Math.PI) / 3)).toFixed(2)}" cy="${(8 + 5 * Math.sin((i * Math.PI) / 3)).toFixed(2)}" r="1.7" fill="currentColor"/>`).join(""), "ring"),
  plus: svg('<path d="M6.2 2h3.6v4.2H14v3.6H9.8V14H6.2V9.8H2V6.2h4.2Z" fill="currentColor"/>', "plus"),
  leak: svg('<path d="M8 1.5 15 14H1Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 5.5v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11.8" r="1.1" fill="currentColor"/>', "warning"),
  neck: svg('<path d="M3 2h10L9.2 7.4v1.2L13 14H3l3.8-5.4V7.4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>', "hourglass"),
  lid: svg('<rect x="2" y="5" width="12" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 5v7M8 5v7M11 5v7M2 8.5h12M6 5V3.2h4V5" fill="none" stroke="currentColor" stroke-width="1.2"/>', "grid lid"),
  check: svg('<path d="m3 8.5 3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', "tick"),
  tray: svg('<path d="M1.5 9h13l-1.5 4h-10Z" fill="currentColor"/><path d="M8 2.5v4.5" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1.6 1.4"/>', "tray"),
};

export const PLACE_ICON = { individuals: "dot", families: "house", teams: "three", communities: "ring", services: "plus" };
