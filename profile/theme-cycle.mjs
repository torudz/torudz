// Combines the light and dark render of a card into ONE svg that plays the light
// build, then cross-fades to the dark build, then back to light, forever.
//
// How it works (CSS only, so it is allowed inside a GitHub <img>):
//   - Both versions live in the same svg, in <g class="gL"> and <g class="gD">.
//   - Every class / keyframe name is prefixed (L_ / D_) so the two sets don't clash.
//   - Each card's own animations are re-timed to fit into PHASE seconds and
//     stretched to a CYCLE (= 2 x PHASE) duration. The light set starts at 0s, the
//     dark set starts PHASE seconds later, so each plays once per cycle.
//   - After its build/hold/clear the card is empty for GAP seconds. The group
//     cross-fade happens inside that empty gap, so you never see a half-built card
//     change colour.
//   - prefers-reduced-motion: no movement, the finished card is shown in the
//     viewer's own colour scheme.

export const PHASE = 14; // seconds each theme stays on screen (build, hold, clear)
const GAP = 0.9; // empty seconds at the end of a phase
const FADE = 0.8; // cross-fade length, inside the gap
const CYCLE = PHASE * 2;

const TIME_G = /(?<![\w.#-])(\d+(?:\.\d+)?)s(?![\w-])/g;

function extractKeyframes(css) {
  const kf = new Map();
  const re = /@keyframes\s+([\w-]+)\s*\{/g;
  let rest = "";
  let last = 0;
  let m;
  while ((m = re.exec(css))) {
    let depth = 1;
    let j = re.lastIndex;
    while (depth && j < css.length) {
      const ch = css[j++];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
    }
    const inner = css.slice(re.lastIndex, j - 1);
    const frames = [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((f) => ({
      stops: f[1].split(",").map((s) => s.trim()),
      decl: f[2].trim(),
    }));
    kf.set(m[1], frames);
    rest += css.slice(last, m.index);
    last = j;
    re.lastIndex = j;
  }
  rest += css.slice(last);
  return { rest, kf };
}

function analyse(css) {
  const { rest, kf } = extractKeyframes(css);
  const dur = new Map(); // keyframe name -> original duration in seconds
  let dmax = 0; // longest animation-delay used by any element
  for (const m of rest.matchAll(/animation\s*:\s*([^;}]+)/g)) {
    const v = m[1];
    if (/^\s*none\b/.test(v)) continue;
    const times = [...v.matchAll(TIME_G)].map((t) => parseFloat(t[1]));
    const name = [...kf.keys()].find((n) => new RegExp(`(?<![\\w-])${n}(?![\\w-])`).test(v));
    if (!name || !times.length) continue;
    dur.set(name, times[0]);
    if (times[1]) dmax = Math.max(dmax, times[1]);
  }
  for (const m of rest.matchAll(/animation-delay\s*:\s*(\d+(?:\.\d+)?)s/g)) {
    dmax = Math.max(dmax, parseFloat(m[1]));
  }
  return { rest, kf, dur, dmax };
}

function emitKeyframes(name, frames, factor) {
  const pct = (s) => (s === "from" ? 0 : s === "to" ? 100 : parseFloat(s));
  let endState = null;
  const out = frames.map((f) => {
    const stops = f.stops.map(pct);
    if (stops.includes(100)) endState = f.decl;
    return `${stops.map((p) => (p * factor).toFixed(3) + "%").join(", ")} { ${f.decl} }`;
  });
  if (endState === null) throw new Error(`@keyframes ${name} has no 100% frame, cannot hold its end state`);
  // After the build/hold/clear, stay in the cleared end state until the cycle restarts.
  out.push(`100% { ${endState} }`);
  return `@keyframes ${name} { ${out.join(" ")} }`;
}

function esc(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function pc(seconds) {
  return ((seconds / CYCLE) * 100).toFixed(3) + "%";
}

export function composeCycle(light, dark) {
  const L = analyse(light.css);
  const D = analyse(dark.css);
  const dmax = Math.max(L.dmax, D.dmax);
  const origMax = Math.max(...L.dur.values());
  const scale = (PHASE - GAP - dmax) / origMax; // squeeze or stretch the build to fit the phase
  if (!(scale > 0)) throw new Error("PHASE is too short for this card's animation delays");

  const build = (card, info, prefix, shift) => {
    let css = info.rest;
    css = css.replace(/\.([A-Za-z_][\w-]*)/g, (_, n) => `.${prefix}${n}`);
    css = css.replace(/animation\s*:\s*([^;}]+)/g, (full, v) => {
      if (/^\s*none\b/.test(v)) return full;
      let out = v;
      const name = [...info.kf.keys()].find((n) => new RegExp(`(?<![\\w-])${n}(?![\\w-])`).test(v));
      if (name) out = out.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`), prefix + name);
      const hasDelay = [...v.matchAll(TIME_G)].length >= 2;
      let n = 0;
      out = out.replace(TIME_G, (m, num) => {
        n++;
        if (n === 1) return `${CYCLE}s` + (!hasDelay && shift ? ` ${shift}s` : "");
        if (n === 2) return `${(parseFloat(num) + shift).toFixed(2)}s`;
        return m;
      });
      if (!/\b(backwards|both)\b/.test(out)) out = out.trimEnd() + " backwards";
      return `animation: ${out}`;
    });
    css = css.replace(/animation-delay\s*:\s*(\d+(?:\.\d+)?)s/g, (_, d) => `animation-delay: ${(parseFloat(d) + shift).toFixed(2)}s`);

    const keyframes = [...info.kf.entries()]
      .map(([name, frames]) => {
        const active = (info.dur.get(name) ?? origMax) * scale;
        return emitKeyframes(prefix + name, frames, active / CYCLE);
      })
      .join("\n    ");

    const markup = (card.bg + card.body).replace(/class="([^"]*)"/g, (_, v) => {
      return `class="${v.split(/\s+/).filter(Boolean).map((c) => prefix + c).join(" ")}"`;
    });
    return { css: `${css}\n    ${keyframes}`, markup };
  };

  const l = build(light, L, "L_", 0);
  const d = build(dark, D, "D_", PHASE);

  const eps = 0.01;
  const switchCss = `
    .gL { opacity: 1; animation: cycL ${CYCLE}s linear infinite; }
    .gD { opacity: 0; animation: cycD ${CYCLE}s linear infinite; }
    @keyframes cycL {
      0%, ${pc(PHASE)} { opacity: 1; }
      ${pc(PHASE + eps)}, ${pc(CYCLE - FADE)} { opacity: 0; }
      ${pc(CYCLE - FADE + eps)}, 100% { opacity: 1; }
    }
    @keyframes cycD {
      0%, ${pc(PHASE - FADE)} { opacity: 0; }
      ${pc(PHASE)}, ${pc(CYCLE - FADE)} { opacity: 1; }
      100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }
    @media (prefers-reduced-motion: reduce) and (prefers-color-scheme: dark) {
      .gL { opacity: 0 !important; }
      .gD { opacity: 1 !important; }
    }`;

  const { width, height, title, fonts } = light;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fonts}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${l.css}
    ${d.css}
    ${switchCss}
  </style>
  <g class="gL">${l.markup}</g>
  <g class="gD">${d.markup}</g>
</svg>
`;
}
