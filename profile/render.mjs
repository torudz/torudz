import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(resolve(root, "profile/config.json"), "utf8"));
const dataPath = resolve(root, "profile/data/github.json");
const outDir = resolve(root, "profile/cards");

const font400Buf = await readFile(
  resolve(root, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2"),
);
const font700Buf = await readFile(
  resolve(root, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2"),
);

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const ICON_MAP = {
  python: simpleIcons.siPython,
  php: simpleIcons.siPhp,
  java: simpleIcons.siOpenjdk,
  html5: simpleIcons.siHtml5,
  css: simpleIcons.siCss,
  lua: simpleIcons.siLua,
  robloxstudio: simpleIcons.siRobloxstudio,
  git: simpleIcons.siGit,
  javascript: simpleIcons.siJavascript,
  mysql: simpleIcons.siMysql,
  nodedotjs: simpleIcons.siNodedotjs,
  github: simpleIcons.siGithub,
  linux: simpleIcons.siLinux,
  docker: simpleIcons.siDocker,
  instagram: simpleIcons.siInstagram,
  facebook: simpleIcons.siFacebook,
};

// Simple line icons for tools/links missing from simple-icons.
const LINE_ICONS = {
  sql: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/><path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/></g>`,
  vscode: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.8 3.2 20.5 5v14l-3.7 1.8L7.5 12l9.3-8.8Z"/><path d="M16.8 3.2v17.6"/><path d="m3.5 8.5 4 3.5-4 3.5L5.2 17l4.6-5L5.2 7 3.5 8.5Z"/></g>`,
  mail: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.2L20.5 7"/></g>`,
};

// 5x7 uppercase pixel font (A-Z, 0-9, space, -, _, .)
const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  ".": ["00", "00", "00", "00", "00", "11", "11"],
};

// 7 accent shades for the 40x40 portrait.
// Ordered from lightest luminance -> darkest luminance on light mode,
// and darkest -> brightest on dark mode (flipped so both read as a face).
const PORTRAIT_SHADES = {
  light: ["#FBE6DF", "#F7CBC2", "#F1A299", "#EA6E66", "#E1141A", "#AD0D12", "#5E070B"],
  dark: ["#3D0D10", "#6B1015", "#9C1219", "#C7151C", "#E1141A", "#F45B5E", "#FF9C9E"],
};

// Distinct colors for the 10x10 language waffle chart.
const LANG_FALLBACK_COLORS = ["#E1141A", "#F08A80", "#4F5D95", "#b07219", "#3572A5", "#e34c26", "#f1e05a", "#663399"];

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function seededRand(seedStr) {
  let h = createHash("sha256").update(seedStr).digest().readUInt32BE(0);
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shortHash(text) {
  return createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function fmtNum(n) {
  return Number(n).toLocaleString("en-US");
}

function fmtShortDate(iso) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function fmtMonthDay(iso) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function renderIcon(iconName, color, size, x = 0, y = 0) {
  const si = ICON_MAP[iconName];
  const scale = size / 24;
  if (si) {
    return `<g transform="translate(${x} ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${color}"/></g>`;
  }
  const line = LINE_ICONS[iconName];
  if (line) {
    return `<g transform="translate(${x} ${y}) scale(${scale.toFixed(4)})">${line.replace(/COLOR/g, color)}</g>`;
  }
  // Minimal square fallback icon.
  return `<g transform="translate(${x} ${y}) scale(${scale.toFixed(4)})"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="${color}" stroke-width="2"/><rect x="9" y="9" width="6" height="6" rx="1" fill="${color}"/></g>`;
}

function sampleBadge(x, y, t) {
  return `<g class="sample-badge" transform="translate(${x} ${y})">
    <rect x="0" y="0" width="90" height="22" rx="5" fill="${t.squares[0]}" stroke="${t.border}" stroke-width="1"/>
    <text x="45" y="15" text-anchor="middle" font-size="10.5" fill="${t.secondary}" font-weight="400">Sample data</text>
  </g>`;
}

async function fontFaceCss(regularChars, boldChars = "") {
  const regSet = [...new Set([" ", ...regularChars])].sort().join("");
  const regSub = await subsetFont(font400Buf, regSet, { targetFormat: "woff2" });
  let css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${regSub.toString("base64")}) format('woff2');}`;
  if (boldChars.trim().length > 0) {
    const boldSet = [...new Set([" ", ...boldChars])].sort().join("");
    const boldSub = await subsetFont(font700Buf, boldSet, { targetFormat: "woff2" });
    css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${boldSub.toString("base64")}) format('woff2');}`;
  }
  return css;
}

async function svgWrap({ width, height, title, theme, regularText, boldText = "", css, body }) {
  const fonts = await fontFaceCss(regularText, boldText);
  const t = config.theme[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fonts}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

// ---------- Data loading ----------
function buildSampleData() {
  const rand = seededRand("torudz-sample-v1");
  const end = new Date("2026-12-20T00:00:00Z");
  const days = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    let count = 0;
    const r = rand();
    // Create a clean demo longest streak of 18 days ending 40 days ago, and current streak of 4 days.
    if (i >= 40 && i < 58) count = 2 + Math.floor(rand() * 7);
    else if (i <= 3) count = 1 + Math.floor(rand() * 5);
    else if (r > 0.62) count = 1 + Math.floor(rand() * 3);
    else if (r > 0.85) count = 4 + Math.floor(rand() * 6);
    else if (r > 0.94) count = 9 + Math.floor(rand() * 6);
    const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
    days.push({ date: iso, contributionCount: count, level });
  }
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7) });
  }
  const total = days.reduce((s, d) => s + d.contributionCount, 0);
  return {
    isSample: true,
    stats: {
      commits: 184,
      prs: 12,
      issues: 7,
      stars: 19,
      repos: 8,
      followers: 14,
    },
    languages: [
      { name: "Java", size: 41000, color: "#b07219" },
      { name: "PHP", size: 24000, color: "#4F5D95" },
      { name: "JavaScript", size: 13000, color: "#E5A500" },
      { name: "Lua", size: 10000, color: "#000080" },
      { name: "Python", size: 7000, color: "#3572A5" },
      { name: "HTML", size: 5000, color: "#e34c26" },
    ],
    calendar: { totalContributions: total, weeks },
  };
}

let ghData;
if (existsSync(dataPath)) {
  const raw = JSON.parse(await readFile(dataPath, "utf8"));
  ghData = {
    isSample: false,
    stats: raw.stats,
    languages: raw.languages ?? [],
    calendar: {
      totalContributions: raw.calendar.totalContributions,
      weeks: raw.calendar.weeks.map((w) => ({
        contributionDays: w.contributionDays.map((d) => ({
          date: d.date,
          contributionCount: d.contributionCount,
          level: LEVEL_MAP[d.contributionLevel] ?? (d.contributionCount > 0 ? Math.min(4, Math.ceil(d.contributionCount / 3)) : 0),
        })),
      })),
    },
  };
} else {
  ghData = buildSampleData();
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
  let longest = { len: 0, start: null, end: null, dates: new Set() };
  let run = 0;
  let runStart = null;
  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.len) {
        longest = { len: run, start: runStart, end: d.date, dates: new Set() };
      }
    } else {
      run = 0;
      runStart = null;
    }
  }
  if (longest.len > 0) {
    for (const d of days) {
      if (d.date >= longest.start && d.date <= longest.end) longest.dates.add(d.date);
    }
  }
  let current = { len: 0, start: null, end: null };
  let idx = days.length - 1;
  // Allow today to have 0 contributions without breaking an ongoing streak ending yesterday.
  if (idx >= 0 && days[idx].contributionCount === 0) idx--;
  for (; idx >= 0 && days[idx].contributionCount > 0; idx--) {
    if (current.len === 0) current.end = days[idx].date;
    current.start = days[idx].date;
    current.len++;
  }
  return {
    days,
    total: days.reduce((s, d) => s + d.contributionCount, 0),
    rangeStart: days[0]?.date ?? "",
    rangeEnd: days[days.length - 1]?.date ?? "",
    longest,
    current,
  };
}

// ---------- Portrait processor (40x40 grid, 7 accent shades) ----------
async function processPortrait() {
  const N = 40;
  const imgPath = resolve(root, config.photo.path);
  const meta = await sharp(imgPath).metadata();
  const c = config.photo.crop;
  const left = Math.max(0, Math.round(meta.width * c.left));
  const top = Math.max(0, Math.round(meta.height * c.top));
  const width = Math.min(meta.width - left, Math.round(meta.width * c.width));
  const height = Math.min(meta.height - top, Math.round(meta.height * c.height));

  const { data } = await sharp(imgPath)
    .extract({ left, top, width, height })
    .resize(N, N, { fit: "cover", kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lum = new Float32Array(N * N);
  const sat = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sat[i] = mx - mn;
  }

  // Flood-fill plain grayscale background from the outer edges.
  const isBg = new Uint8Array(N * N);
  const queue = [];
  const tryPush = (idx) => {
    if (isBg[idx]) return;
    // Background is low-chroma grayscale and not a dark outline pixel.
    if (sat[idx] <= 24 && lum[idx] >= 65 && lum[idx] <= 228) {
      isBg[idx] = 1;
      queue.push(idx);
    }
  };
  for (let x = 0; x < N; x++) {
    tryPush(x);
    tryPush((N - 1) * N + x);
  }
  for (let y = 0; y < N; y++) {
    tryPush(y * N);
    tryPush(y * N + (N - 1));
  }
  while (queue.length > 0) {
    const cur = queue.pop();
    const x = cur % N;
    const y = (cur / N) | 0;
    if (x > 0) tryPush(cur - 1);
    if (x < N - 1) tryPush(cur + 1);
    if (y > 0) tryPush(cur - N);
    if (y < N - 1) tryPush(cur + N);
  }

  // Remove isolated dark stray specks from the snowy background using largest connected component.
  const visited = new Uint8Array(N * N);
  let bestComp = [];
  for (let i = 0; i < N * N; i++) {
    if (isBg[i] || visited[i]) continue;
    const comp = [];
    const stack = [i];
    visited[i] = 1;
    while (stack.length > 0) {
      const cur = stack.pop();
      comp.push(cur);
      const x = cur % N;
      const y = (cur / N) | 0;
      const neighbors = [];
      if (x > 0) neighbors.push(cur - 1);
      if (x < N - 1) neighbors.push(cur + 1);
      if (y > 0) neighbors.push(cur - N);
      if (y < N - 1) neighbors.push(cur + N);
      for (const nb of neighbors) {
        if (!isBg[nb] && !visited[nb]) {
          visited[nb] = 1;
          stack.push(nb);
        }
      }
    }
    if (comp.length > bestComp.length) bestComp = comp;
  }
  const keep = new Uint8Array(N * N);
  for (const idx of bestComp) keep[idx] = 1;
  for (let i = 0; i < N * N; i++) {
    if (!keep[i]) isBg[i] = 1;
  }

  // Compute percentile-ish spread across foreground luminance so 7 shades keep detail.
  const fg = [];
  for (let i = 0; i < N * N; i++) {
    if (!isBg[i]) fg.push(lum[i]);
  }
  fg.sort((a, b) => a - b);
  const q = (p) => fg[Math.min(fg.length - 1, Math.floor(fg.length * p))] ?? 128;
  // Blend linear thresholds with fixed structural bands so outlines/eyes/cheeks/hat/face separate cleanly.
  const grid = new Int8Array(N * N);
  const lo = Math.min(q(0.05), 80);
  const hi = Math.max(q(0.95), 220);
  for (let i = 0; i < N * N; i++) {
    if (isBg[i]) {
      grid[i] = -1;
    } else {
      const norm = Math.max(0, Math.min(1, (lum[i] - lo) / (hi - lo || 1)));
      // bucket 0 = darkest (outline/eyes), 6 = brightest (face cream)
      let bucket = Math.min(6, Math.floor(norm * 7));
      // Keep warm red/pink areas (hat, blush) distinct from cream face.
      const r = data[i * 3];
      const g = data[i * 3 + 1];
      const b = data[i * 3 + 2];
      if (r - g > 70 && r > 140) bucket = Math.min(bucket, 2); // Santa hat red
      else if (r - g > 25 && r > 190 && b < 220 && g > 140 && g < 210) bucket = 3; // pink blush/ear
      grid[i] = bucket;
    }
  }
  return { N, grid };
}

const portrait = await processPortrait();

// ---------- Card 1: Header (1280 x 420) ----------
async function renderHeader(theme) {
  const W = 1280;
  const H = 420;
  const t = config.theme[theme];
  const shades = PORTRAIT_SHADES[theme];
  const { N, grid } = portrait;

  // Portrait: 40x40 rounded squares on the left.
  const pSize = 7;
  const pGap = 1;
  const pSpan = N * (pSize + pGap) - pGap; // 319
  const pX = 48;
  const pY = Math.round((H - pSpan) / 2);

  // Use 16 wave buckets for compact CSS and smooth diagonal ripple.
  const pRects = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const b = grid[y * N + x];
      // Light mode: dark pixel -> darkest shade (index 6); dark mode: bright pixel -> brightest shade (index 6).
      const fill = b === -1 ? t.squares[0] : theme === "light" ? shades[6 - b] : shades[b];
      const op = b === -1 ? (theme === "light" ? "0.65" : "0.45") : "1";
      const wave = Math.floor(((x + y) / ((N - 1) * 2)) * 15);
      pRects.push(
        `<rect class="px w${wave}" x="${pX + x * (pSize + pGap)}" y="${pY + y * (pSize + pGap)}" width="${pSize}" height="${pSize}" rx="1.6" fill="${fill}" fill-opacity="${op}"/>`,
      );
    }
  }

  // Name in 5x7 pixel font on a contribution-style grid of squares.
  const name = config.name.toUpperCase();
  const glyphs = [...name].map((ch) => PIXEL_FONT[ch] ?? PIXEL_FONT[" "]);
  const textCols = glyphs.reduce((s, g) => s + g[0].length, 0) + (glyphs.length - 1);
  const padCols = 2;
  const cols = textCols + padCols * 2;
  const rows = 13; // 3 top + 7 glyph + 3 bottom
  const cell = 13;
  const gap = 3;
  const gridW = cols * (cell + gap) - gap;
  const gridH = rows * (cell + gap) - gap;
  const gX = 408 + Math.round((824 - gridW) / 2);
  const gY = 58;

  const isNameCell = Array.from({ length: rows }, () => Array(cols).fill(false));
  let curCol = padCols;
  for (const glyph of glyphs) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < glyph[r].length; c++) {
        if (glyph[r][c] === "1") isNameCell[r + 3][curCol + c] = true;
      }
    }
    curCol += glyph[0].length + 1;
  }

  const rand = seededRand("header-noise-" + config.name);
  const nRects = [];
  const nameHot = theme === "light" ? t.squares[3] : t.squares[4];
  const sweepColor = theme === "light" ? t.squares[4] : "#FFB2B4";
  const noiseBase = [t.squares[0], t.squares[1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rv = rand();
      const baseFill = rv < 0.72 ? noiseBase[0] : noiseBase[1];
      const rx = gX + c * (cell + gap);
      const ry = gY + r * (cell + gap);
      if (isNameCell[r][c]) {
        const colBucket = Math.floor((c / cols) * 16);
        nRects.push(
          `<rect class="nm" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${baseFill}"/>`,
          `<rect class="lit l${colBucket}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${nameHot}"/>`,
          `<rect class="sw l${colBucket}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${sweepColor}"/>`,
        );
      } else {
        nRects.push(`<rect x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${baseFill}"/>`);
      }
    }
  }

  const roleText = config.role;
  const locText = config.location;
  const handleText = `@${config.username}`;

  const waveCss = Array.from({ length: 16 }, (_, i) => `.w${i}{animation-delay:${(i * 0.08).toFixed(2)}s}`).join("\n");
  const litCss = Array.from({ length: 16 }, (_, i) => `.l${i}{animation-delay:${(i * 0.075).toFixed(2)}s}`).join("\n");

  const css = `
    .px {
      transform-box: fill-box;
      transform-origin: center;
      animation: pxPop 13s ease-out infinite backwards;
    }
    ${waveCss}
    @keyframes pxPop {
      0% { opacity: 0; transform: scale(0.25); }
      4% { opacity: 1; transform: scale(1.08); }
      6.5%, 80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .lit {
      animation: litUp 13s ease-out infinite backwards;
    }
    @keyframes litUp {
      0%, 8% { opacity: 0; }
      13%, 82% { opacity: 1; }
      88%, 100% { opacity: 0; }
    }
    .sw {
      opacity: 0;
      animation: sweep 13s ease-in-out infinite backwards;
    }
    @keyframes sweep {
      0%, 28% { opacity: 0; }
      33% { opacity: 0.9; }
      39%, 62% { opacity: 0; }
      67% { opacity: 0.75; }
      73%, 100% { opacity: 0; }
    }
    ${litCss}
    .meta {
      animation: fadeMeta 13s ease-out infinite backwards;
    }
    @keyframes fadeMeta {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      16%, 82% { opacity: 1; transform: translateY(0); }
      88%, 100% { opacity: 0; transform: translateY(4px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .sw { opacity: 0 !important; }
      .lit { opacity: 1 !important; }
    }
  `;

  const body = `
    <rect x="${pX - 10}" y="${pY - 10}" width="${pSpan + 20}" height="${pSpan + 20}" rx="12" fill="none" stroke="${t.border}" stroke-width="1"/>
    ${pRects.join("")}
    <rect x="${gX - 10}" y="${gY - 10}" width="${gridW + 20}" height="${gridH + 20}" rx="12" fill="none" stroke="${t.border}" stroke-width="1"/>
    ${nRects.join("")}
    <g class="meta">
      <text x="${gX - 4}" y="314" font-size="19" font-weight="700" fill="${t.text}">${esc(roleText)}</text>
      <g transform="translate(${gX - 4} 336)">
        <rect x="2" y="3" width="12" height="12" rx="2" fill="${t.squares[3]}"/>
        <rect x="6" y="7" width="4" height="4" rx="1" fill="${t.card}"/>
        <rect x="6.5" y="15" width="3" height="3" rx="0.5" fill="${t.squares[3]}"/>
        <text x="24" y="14" font-size="15.5" font-weight="400" fill="${t.secondary}">${esc(locText)}<tspan dx="24" fill="${t.squares[3]}">${esc(handleText)}</tspan></text>
      </g>
    </g>
  `;

  return svgWrap({
    width: W,
    height: H,
    title: `${config.name} — ${roleText}`,
    theme,
    regularText: locText + handleText,
    boldText: roleText,
    css,
    body,
  });
}

// ---------- Card 2: About (git log --graph, 1280 x 296) ----------
async function renderAbout(theme) {
  const W = 1280;
  const H = 296;
  const t = config.theme[theme];
  const commits = config.about;
  const rowY0 = 98;
  const rowStep = 50;
  const gx = 58;
  const lineH = (commits.length - 1) * rowStep;

  const regChars = ["$ git log --graph --oneline", "HEAD -> main"];
  const boldChars = ["git log --graph"];
  const rows = [];

  for (let i = 0; i < commits.length; i++) {
    const c = commits[i];
    const hash = shortHash(c.message);
    const y = rowY0 + i * rowStep;
    const isHead = Boolean(c.head || i === 0);
    const headTspan = isHead
      ? `<tspan dx="14" font-size="13.5" font-weight="700" fill="${t.squares[3]}">(HEAD -&gt; main)</tspan>`
      : "";
    regChars.push(hash, c.message, c.date);
    boldChars.push("(HEAD -> main)");

    rows.push(`
      <g class="commit c${i}">
        <rect x="${gx - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${isHead ? t.squares[3] : t.squares[2]}" stroke="${isHead ? t.squares[4] : t.border}" stroke-width="${isHead ? 1.5 : 1}"/>
        ${isHead ? `<rect x="${gx - 3}" y="${y - 3}" width="6" height="6" rx="1" fill="${t.card}"/>` : ""}
        <text x="${gx + 26}" y="${y + 5}" font-size="14.5" font-weight="400" fill="${t.squares[3]}">${hash}</text>
        <text x="${gx + 96}" y="${y + 5}" font-size="15" font-weight="400" fill="${t.text}">${esc(c.message)}${headTspan}</text>
        <text x="${W - 44}" y="${y + 5}" text-anchor="end" font-size="13.5" font-weight="400" fill="${t.secondary}">${esc(c.date)}</text>
      </g>
    `);
  }

  const cDelays = commits.map((_, i) => `.c${i}{animation-delay:${(0.18 + i * 0.34).toFixed(2)}s}`).join("\n");
  const css = `
    .branch-line {
      stroke-dasharray: ${lineH};
      stroke-dashoffset: 0;
      animation: drawLine 12s ease-out infinite;
    }
    @keyframes drawLine {
      0% { stroke-dashoffset: ${lineH}; }
      14%, 82% { stroke-dashoffset: 0; }
      89%, 100% { stroke-dashoffset: ${lineH}; }
    }
    .commit {
      animation: commitIn 12s ease-out infinite backwards;
    }
    ${cDelays}
    @keyframes commitIn {
      0% { opacity: 0; transform: translateX(-10px); }
      6%, 80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const body = `
    <g>
      <rect x="34" y="24" width="10" height="10" rx="2" fill="${t.squares[3]}"/>
      <rect x="50" y="24" width="10" height="10" rx="2" fill="${t.squares[2]}"/>
      <rect x="66" y="24" width="10" height="10" rx="2" fill="${t.squares[1]}"/>
      <text x="92" y="34" font-size="14" font-weight="700" fill="${t.text}">git log --graph</text>
      <text x="${W - 44}" y="34" text-anchor="end" font-size="13" fill="${t.secondary}">--oneline --decorate</text>
      <line x1="34" y1="54" x2="${W - 34}" y2="54" stroke="${t.border}" stroke-width="1"/>
    </g>
    <line class="branch-line" x1="${gx}" y1="${rowY0}" x2="${gx}" y2="${rowY0 + lineH}" stroke="${t.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rows.join("")}
  `;

  return svgWrap({
    width: W,
    height: H,
    title: "About — git log",
    theme,
    regularText: regChars.join("") + "--oneline --decorate",
    boldText: boldChars.join(""),
    css,
    body,
  });
}

// ---------- Card 3: Stack (8 square tiles per row, 1280 x 390) ----------
async function renderStack(theme) {
  const W = 1280;
  const cols = 8;
  const items = config.stack;
  const rows = Math.ceil(items.length / cols);
  const gap = 14;
  const padX = 48;
  const tile = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols); // 135
  const gridStartX = Math.round((W - (cols * tile + (cols - 1) * gap)) / 2);
  const gridStartY = 74;
  const H = gridStartY + rows * tile + (rows - 1) * gap + 34;
  const t = config.theme[theme];

  const regChars = ["tools", ...items.map((i) => i.name)];
  const boldChars = ["stack"];
  const tiles = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const r = (i / cols) | 0;
    const c = i % cols;
    const tx = gridStartX + c * (tile + gap);
    const ty = gridStartY + r * (tile + gap);
    const fontSize = item.name.length > 11 ? 11.5 : 13;
    tiles.push(`
      <g class="tile t${i}">
        <rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="12" fill="${t.squares[0]}" stroke="${t.border}" stroke-width="1"/>
        <rect x="${tx + 12}" y="${ty + 12}" width="8" height="8" rx="2" fill="${t.squares[(i % 3) + 1]}"/>
        ${renderIcon(item.icon, t.text, 44, tx + Math.round((tile - 44) / 2), ty + 34)}
        <text x="${tx + tile / 2}" y="${ty + 106}" text-anchor="middle" font-size="${fontSize}" font-weight="400" fill="${t.text}">${esc(item.name)}</text>
      </g>
    `);
  }

  const delays = items.map((_, i) => `.t${i}{animation-delay:${(i * 0.08).toFixed(2)}s}`).join("\n");
  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip 12.5s ease-out infinite backwards;
    }
    ${delays}
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.08) scaleY(0.9); }
      4.5% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      7%, 82% { opacity: 1; transform: scaleX(1) scaleY(1); }
      88%, 100% { opacity: 0; transform: scaleX(0.08) scaleY(0.9); }
    }
  `;

  const body = `
    <g>
      <rect x="48" y="29" width="12" height="12" rx="2.5" fill="${t.squares[3]}"/>
      <text x="70" y="40" font-size="16" font-weight="700" fill="${t.text}">stack</text>
      <text x="${W - 48}" y="40" text-anchor="end" font-size="13.5" fill="${t.secondary}">${items.length} tools</text>
    </g>
    ${tiles.join("")}
  `;

  return svgWrap({
    width: W,
    height: H,
    title: `Tech stack — ${items.length} tools`,
    theme,
    regularText: regChars.join("") + String(items.length),
    boldText: boldChars.join(""),
    css,
    body,
  });
}

// ---------- Card 4: Stats (half width, 630 x 330) ----------
async function renderStats(theme) {
  const W = 630;
  const H = 330;
  const t = config.theme[theme];
  const s = ghData.stats;
  const metrics = [
    { label: "Commits", value: s.commits },
    { label: "PRs", value: s.prs },
    { label: "Issues", value: s.issues },
    { label: "Stars", value: s.stars },
    { label: "Repos", value: s.repos },
  ];

  const maxBlocks = 9;
  const blockH = 17;
  const blockW = 48;
  const blockGap = 4;
  const maxLog = Math.max(...metrics.map((m) => Math.log10(m.value + 1)), 1);
  const colStep = 108;
  const startX = 68;
  const baseY = 274;

  const elems = [];
  const regChars = ["followers", "Sample data", ...metrics.map((m) => m.label), String(s.followers)];
  const boldChars = ["stats", ...metrics.map((m) => fmtNum(m.value))];

  metrics.forEach((m, ci) => {
    const count = m.value <= 0 ? 0 : Math.max(1, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks));
    const cx = startX + ci * colStep;
    // Empty ghost track so alignment is crisp.
    for (let b = 0; b < maxBlocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      elems.push(`<rect x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${t.squares[0]}" fill-opacity="0.28"/>`);
    }
    for (let b = 0; b < count; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(maxBlocks - 1, 1)) * 4));
      const delayIdx = Math.min(19, ci * 2 + b);
      elems.push(
        `<rect class="blk b${delayIdx}" x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${t.squares[shadeIdx]}"/>`,
      );
    }
    const valY = baseY - count * (blockH + blockGap) - 10;
    elems.push(
      `<text class="lbl l${ci}" x="${cx + blockW / 2}" y="${valY}" text-anchor="middle" font-size="16" font-weight="700" fill="${t.text}">${esc(fmtNum(m.value))}</text>`,
      `<text x="${cx + blockW / 2}" y="${baseY + 24}" text-anchor="middle" font-size="13" fill="${t.secondary}">${esc(m.label)}</text>`,
    );
  });

  const bDelays = Array.from({ length: 20 }, (_, i) => `.b${i}{animation-delay:${(i * 0.065).toFixed(2)}s}`).join("\n");
  const lDelays = metrics.map((_, i) => `.l${i}{animation-delay:${(0.45 + i * 0.14).toFixed(2)}s}`).join("\n");

  const css = `
    .blk {
      transform-box: fill-box;
      transform-origin: center;
      animation: dropIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite backwards;
    }
    ${bDelays}
    @keyframes dropIn {
      0% { opacity: 0; transform: translateY(-28px) scale(0.8); }
      5% { opacity: 1; transform: translateY(2px) scale(1.02); }
      7.5%, 80% { opacity: 1; transform: translateY(0) scale(1); }
      87%, 100% { opacity: 0; transform: translateY(10px) scale(0.85); }
    }
    .lbl {
      animation: lblPop 12s ease-out infinite backwards;
    }
    ${lDelays}
    @keyframes lblPop {
      0% { opacity: 0; transform: translateY(-6px); }
      5%, 80% { opacity: 1; transform: translateY(0); }
      87%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <g>
      <rect x="34" y="28" width="12" height="12" rx="2.5" fill="${t.squares[3]}"/>
      <text x="56" y="39" font-size="16" font-weight="700" fill="${t.text}">stats</text>
      ${ghData.isSample ? sampleBadge(118, 22, t) : ""}
      <text x="${W - 34}" y="39" text-anchor="end" font-size="12.5" fill="${t.secondary}">${fmtNum(s.followers)} followers</text>
    </g>
    ${elems.join("")}
  `;

  return svgWrap({
    width: W,
    height: H,
    title: `GitHub stats${ghData.isSample ? " (Sample data)" : ""}`,
    theme,
    regularText: regChars.join("") + "log scale",
    boldText: boldChars.join(""),
    css,
    body,
  });
}

// ---------- Card 5: Languages (half width, 10x10 grid = 1% each, 630 x 330) ----------
function allocatePercent100(langs) {
  if (!langs.length) return [];
  const top = langs.slice(0, 6);
  const restSize = langs.slice(6).reduce((s, l) => s + l.size, 0);
  const grouped = restSize > 0 ? [...top, { name: "Other", size: restSize, color: null }] : top;
  const total = grouped.reduce((s, l) => s + l.size, 0);
  if (total <= 0) return [];
  // Largest remainder method so squares always sum to exactly 100.
  const exact = grouped.map((l, i) => {
    const raw = (l.size / total) * 100;
    return { ...l, idx: i, floor: Math.floor(raw), rem: raw - Math.floor(raw) };
  });
  let left = 100 - exact.reduce((s, l) => s + l.floor, 0);
  const sorted = [...exact].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < sorted.length && left > 0; i++) {
    sorted[i].floor++;
    left--;
  }
  return exact.map((l) => ({ name: l.name, pct: l.floor, color: l.color })).filter((l) => l.pct > 0);
}

async function renderLanguages(theme) {
  const W = 630;
  const H = 330;
  const t = config.theme[theme];
  const langs = allocatePercent100(ghData.languages).map((l, i) => ({
    ...l,
    fill: l.name === "Other" ? t.secondary : l.color || LANG_FALLBACK_COLORS[i % LANG_FALLBACK_COLORS.length],
  }));

  const N = 10;
  const cell = 19;
  const gap = 3;
  const gX = 38;
  const gY = 76;

  const cells = [];
  let cursor = 0;
  for (const l of langs) {
    for (let k = 0; k < l.pct && cursor < 100; k++) {
      cells.push(l.fill);
      cursor++;
    }
  }
  while (cells.length < 100) cells.push(t.squares[0]);

  const rects = [];
  for (let i = 0; i < 100; i++) {
    const r = (i / N) | 0;
    const c = i % N;
    const wave = Math.floor(i / 5); // 20 waves
    rects.push(
      `<rect class="sq s${wave}" x="${gX + c * (cell + gap)}" y="${gY + r * (cell + gap)}" width="${cell}" height="${cell}" rx="4" fill="${cells[i]}"/>`,
    );
  }

  const legendX = 296;
  const legendY = 92;
  const regChars = ["Sample data", "No language data", "1 square = 1%"];
  const boldChars = ["languages"];
  const legend = langs.length
    ? langs.map((l, i) => {
        const y = legendY + i * 32;
        regChars.push(l.name, `${l.pct}%`);
        return `
          <g class="leg lg${i}">
            <rect x="${legendX}" y="${y - 12}" width="14" height="14" rx="3.5" fill="${l.fill}"/>
            <text x="${legendX + 26}" y="${y}" font-size="14.5" fill="${t.text}">${esc(l.name)}</text>
            <text x="${W - 38}" y="${y}" text-anchor="end" font-size="14.5" font-weight="700" fill="${t.secondary}">${l.pct}%</text>
          </g>
        `;
      })
    : [`<text x="${legendX}" y="${legendY + 40}" font-size="14" fill="${t.secondary}">No language data</text>`];
  boldChars.push(...langs.map((l) => `${l.pct}%`));

  const sDelays = Array.from({ length: 20 }, (_, i) => `.s${i}{animation-delay:${(i * 0.06).toFixed(2)}s}`).join("\n");
  const lgDelays = langs.map((_, i) => `.lg${i}{animation-delay:${(0.25 + i * 0.14).toFixed(2)}s}`).join("\n");
  const css = `
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop 12s ease-out infinite backwards;
    }
    ${sDelays}
    @keyframes sqPop {
      0% { opacity: 0; transform: scale(0.2); }
      4% { opacity: 1; transform: scale(1.1); }
      6.5%, 80% { opacity: 1; transform: scale(1); }
      87%, 100% { opacity: 0; transform: scale(0.25); }
    }
    .leg {
      animation: legIn 12s ease-out infinite backwards;
    }
    ${lgDelays}
    @keyframes legIn {
      0% { opacity: 0; transform: translateX(8px); }
      5%, 80% { opacity: 1; transform: translateX(0); }
      87%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <g>
      <rect x="34" y="28" width="12" height="12" rx="2.5" fill="${t.squares[3]}"/>
      <text x="56" y="39" font-size="16" font-weight="700" fill="${t.text}">languages</text>
      ${ghData.isSample ? sampleBadge(162, 22, t) : ""}
      <text x="${W - 38}" y="39" text-anchor="end" font-size="12.5" fill="${t.secondary}">1 square = 1%</text>
    </g>
    ${rects.join("")}
    ${legend.join("")}
  `;

  return svgWrap({
    width: W,
    height: H,
    title: `Top languages${ghData.isSample ? " (Sample data)" : ""}`,
    theme,
    regularText: regChars.join(""),
    boldText: boldChars.join(""),
    css,
    body,
  });
}

// ---------- Card 6: Streak (full year graph, 1280 x 285) ----------
async function renderStreak(theme) {
  const W = 1280;
  const H = 285;
  const t = config.theme[theme];
  const weeks = ghData.calendar.weeks;
  const st = computeStreaks(weeks);
  const longestArr = [...st.longest.dates].sort();

  const cell = 13;
  const gap = 3;
  const gX = 48;
  const gY = 98;
  const rects = [];
  const monthLabels = [];
  let lastMonth = -1;

  weeks.forEach((w, wi) => {
    const first = w.contributionDays[0];
    if (first) {
      const m = new Date(first.date + "T00:00:00Z").getUTCMonth();
      if (m !== lastMonth && wi > 0 && wi < weeks.length - 1) {
        const label = new Date(first.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
        monthLabels.push(`<text x="${gX + wi * (cell + gap)}" y="${gY - 12}" font-size="11.5" fill="${t.secondary}">${label}</text>`);
        lastMonth = m;
      } else if (lastMonth === -1) {
        lastMonth = m;
      }
    }
    const wave = Math.floor((wi / Math.max(weeks.length, 1)) * 18);
    w.contributionDays.forEach((d, di) => {
      const x = gX + wi * (cell + gap);
      const y = gY + di * (cell + gap);
      const fill = t.squares[Math.min(4, Math.max(0, d.level))];
      rects.push(`<rect class="cd w${wave}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}"/>`);
      const sIdx = longestArr.indexOf(d.date);
      if (sIdx !== -1) {
        const ringColor = theme === "light" ? t.text : "#FFFFFF";
        rects.push(
          `<rect class="hl h${sIdx}" x="${x - 1}" y="${y - 1}" width="${cell + 2}" height="${cell + 2}" rx="3" fill="${t.squares[4]}" stroke="${ringColor}" stroke-width="1.5"/>`,
        );
      }
    });
  });

  const panelX = 936;
  const rangeStr = st.rangeStart && st.rangeEnd ? `${fmtMonthDay(st.rangeStart)} - ${fmtShortDate(st.rangeEnd)}` : "—";
  const curRange = st.current.len > 0 ? `${fmtMonthDay(st.current.start)} - ${fmtMonthDay(st.current.end)}` : "No active streak";
  const longRange = st.longest.len > 0 ? `${fmtMonthDay(st.longest.start)} - ${fmtMonthDay(st.longest.end)}` : "No contributions";

  const wDelays = Array.from({ length: 18 }, (_, i) => `.w${i}{animation-delay:${(i * 0.055).toFixed(2)}s}`).join("\n");
  const hDelays = longestArr.map((_, i) => `.h${i}{animation-delay:${(i * 0.075).toFixed(2)}s}`).join("\n");

  const css = `
    .cd {
      transform-box: fill-box;
      transform-origin: center;
      animation: cdPop 13s ease-out infinite backwards;
    }
    ${wDelays}
    @keyframes cdPop {
      0% { opacity: 0; transform: scale(0.3); }
      3.5% { opacity: 1; transform: scale(1.1); }
      5.5%, 82% { opacity: 1; transform: scale(1); }
      88%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .hl {
      animation: hlOn 13s ease-out infinite backwards;
    }
    ${hDelays}
    @keyframes hlOn {
      0%, 14% { opacity: 0; }
      18%, 82% { opacity: 1; }
      88%, 100% { opacity: 0; }
    }
    .stat-card {
      animation: statIn 13s ease-out infinite backwards;
    }
    @keyframes statIn {
      0%, 8% { opacity: 0; transform: translateX(10px); }
      14%, 82% { opacity: 1; transform: translateX(0); }
      88%, 100% { opacity: 0; }
    }
  `;

  const legendSq = [0, 1, 2, 3, 4]
    .map((lvl, i) => `<rect x="${gX + 34 + i * 16}" y="228" width="12" height="12" rx="2" fill="${t.squares[lvl]}"/>`)
    .join("");

  const body = `
    <g>
      <rect x="48" y="28" width="12" height="12" rx="2.5" fill="${t.squares[3]}"/>
      <text x="70" y="39" font-size="16" font-weight="700" fill="${t.text}">contributions &amp; streak</text>
      ${ghData.isSample ? sampleBadge(300, 22, t) : ""}
      <text x="${panelX - 30}" y="39" text-anchor="end" font-size="12.5" fill="${t.secondary}">longest streak highlighted</text>
    </g>
    ${monthLabels.join("")}
    ${rects.join("")}
    <g>
      <text x="${gX}" y="238" font-size="11.5" fill="${t.secondary}">Less</text>
      ${legendSq}
      <text x="${gX + 122}" y="238" font-size="11.5" fill="${t.secondary}">More</text>
    </g>
    <line x1="${panelX - 18}" y1="28" x2="${panelX - 18}" y2="${H - 28}" stroke="${t.border}" stroke-width="1"/>
    <g class="stat-card">
      <text x="${panelX + 8}" y="58" font-size="12" fill="${t.secondary}">TOTAL CONTRIBUTIONS</text>
      <text x="${panelX + 8}" y="86" font-size="26" font-weight="700" fill="${t.text}">${fmtNum(ghData.calendar.totalContributions)}</text>
      <text x="${panelX + 8}" y="106" font-size="11.5" fill="${t.secondary}">${esc(rangeStr)}</text>

      <line x1="${panelX + 8}" y1="120" x2="${W - 44}" y2="120" stroke="${t.border}" stroke-width="1"/>

      <text x="${panelX + 8}" y="144" font-size="12" fill="${t.secondary}">CURRENT STREAK</text>
      <text x="${panelX + 8}" y="172" font-size="24" font-weight="700" fill="${t.squares[3]}">${st.current.len} day${st.current.len === 1 ? "" : "s"}</text>
      <text x="${panelX + 8}" y="191" font-size="11.5" fill="${t.secondary}">${esc(curRange)}</text>

      <line x1="${panelX + 8}" y1="204" x2="${W - 44}" y2="204" stroke="${t.border}" stroke-width="1"/>

      <text x="${panelX + 8}" y="226" font-size="12" fill="${t.secondary}">LONGEST STREAK</text>
      <text x="${panelX + 8}" y="252" font-size="24" font-weight="700" fill="${t.text}">${st.longest.len} day${st.longest.len === 1 ? "" : "s"}</text>
      <text x="${panelX + 8}" y="270" font-size="11.5" fill="${t.secondary}">${esc(longRange)}</text>
    </g>
  `;

  const regText = [
    "Sample data",
    "longest streak highlighted",
    "Less More",
    "JanFebMarAprMayJunJulAugSepOctNovDec",
    "TOTAL CONTRIBUTIONS CURRENT STREAK LONGEST STREAK",
    rangeStr,
    curRange,
    longRange,
  ].join("");
  const boldText = `contributions & streak${fmtNum(ghData.calendar.totalContributions)}${st.current.len}${st.longest.len} days`;

  return svgWrap({
    width: W,
    height: H,
    title: `Contribution calendar and streak${ghData.isSample ? " (Sample data)" : ""}`,
    theme,
    regularText: regText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 7a: Projects Heading (1280 x 72) ----------
async function renderProjectsHeading(theme) {
  const W = 1280;
  const H = 72;
  const t = config.theme[theme];
  const count = config.projects.length;
  const label = `${count} repositor${count === 1 ? "y" : "ies"}`;
  const sqs = Array.from({ length: 12 }, (_, i) => {
    const shade = t.squares[i % 5];
    return `<rect class="ps p${i}" x="${192 + i * 16}" y="30" width="11" height="11" rx="2.5" fill="${shade}"/>`;
  }).join("");
  const pDelays = Array.from({ length: 12 }, (_, i) => `.p${i}{animation-delay:${(i * 0.08).toFixed(2)}s}`).join("\n");
  const css = `
    .ps {
      transform-box: fill-box;
      transform-origin: center;
      animation: psPop 11s ease-out infinite backwards;
    }
    ${pDelays}
    @keyframes psPop {
      0% { opacity: 0; transform: scale(0.25); }
      5%, 82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0; transform: scale(0.3); }
    }
  `;
  const body = `
    <rect x="48" y="30" width="12" height="12" rx="2.5" fill="${t.squares[3]}"/>
    <text x="70" y="42" font-size="18" font-weight="700" fill="${t.text}">projects</text>
    ${sqs}
    <text x="${W - 48}" y="41" text-anchor="end" font-size="13.5" fill="${t.secondary}">${esc(label)}</text>
  `;
  return svgWrap({ width: W, height: H, title: "Projects", theme, regularText: label, boldText: "projects", css, body });
}

// ---------- Card 7b: Project card (half width, 630 x 214) ----------
async function renderProject(project, idx, theme) {
  const W = 630;
  const H = 214;
  const t = config.theme[theme];
  const lines = wrapText(project.description, 49).slice(0, 2);

  // Decorative 4x3 corner squares
  const motif = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if (r + c < 2) continue;
      const shade = t.squares[Math.min(4, r + c - 1)];
      motif.push(`<rect class="ms m${r * 4 + c}" x="${W - 96 + c * 15}" y="${22 + r * 15}" width="11" height="11" rx="2.5" fill="${shade}"/>`);
    }
  }

  let tagX = 34;
  const tagsSvg = project.tags.map((tag, ti) => {
    const tw = Math.round(tag.length * 7.8 + 20);
    const svg = `<g class="tg t${ti}"><rect x="${tagX}" y="156" width="${tw}" height="26" rx="6" fill="${t.squares[0]}" stroke="${t.border}" stroke-width="1"/><text x="${tagX + tw / 2}" y="173" text-anchor="middle" font-size="12" fill="${t.secondary}">${esc(tag)}</text></g>`;
    tagX += tw + 8;
    return svg;
  });

  const mDelays = Array.from({ length: 12 }, (_, i) => `.m${i}{animation-delay:${(idx * 0.2 + i * 0.06).toFixed(2)}s}`).join("\n");
  const tDelays = project.tags.map((_, i) => `.t${i}{animation-delay:${(0.3 + idx * 0.2 + i * 0.1).toFixed(2)}s}`).join("\n");
  const css = `
    .ms {
      transform-box: fill-box;
      transform-origin: center;
      animation: msPop 12s ease-out infinite backwards;
    }
    ${mDelays}
    @keyframes msPop {
      0% { opacity: 0; transform: scale(0.2); }
      5%, 80% { opacity: 1; transform: scale(1); }
      87%, 100% { opacity: 0; transform: scale(0.25); }
    }
    .tg, .pbody {
      animation: pIn 12s ease-out infinite backwards;
    }
    ${tDelays}
    @keyframes pIn {
      0% { opacity: 0; transform: translateY(6px); }
      6%, 80% { opacity: 1; transform: translateY(0); }
      87%, 100% { opacity: 0; }
    }
  `;

  const body = `
    ${motif.join("")}
    <g class="pbody">
      <rect x="34" y="34" width="16" height="16" rx="3.5" fill="none" stroke="${t.squares[3]}" stroke-width="2"/>
      <rect x="39" y="39" width="6" height="6" rx="1" fill="${t.squares[3]}"/>
      <text x="62" y="48" font-size="22" font-weight="700" fill="${t.text}">${esc(project.name)}</text>
      ${lines.map((ln, i) => `<text x="34" y="${88 + i * 24}" font-size="14.5" fill="${t.secondary}">${esc(ln)}</text>`).join("")}
      <rect x="${tagX + 8}" y="163" width="12" height="12" rx="3" fill="${project.languageColor || t.squares[3]}"/>
      <text x="${tagX + 27}" y="173" font-size="13" fill="${t.text}">${esc(project.language)}</text>
    </g>
    ${tagsSvg.join("")}
  `;

  return svgWrap({
    width: W,
    height: H,
    title: `${project.name} — ${project.description}`,
    theme,
    regularText: lines.join("") + project.language + project.tags.join(""),
    boldText: project.name,
    css,
    body,
  });
}

// ---------- Card 8: Link button (300 x 88) ----------
async function renderLink(link, idx, theme) {
  const W = 300;
  const H = 88;
  const t = config.theme[theme];
  const bar = [0, 1, 2, 3]
    .map((r) => `<rect class="lb b${r}" x="16" y="${16 + r * 15}" width="8" height="11" rx="2" fill="${t.squares[r === 3 ? 4 : r + 1]}"/>`)
    .join("");
  const bDelays = [0, 1, 2, 3].map((r) => `.b${r}{animation-delay:${(idx * 0.14 + r * 0.08).toFixed(2)}s}`).join("\n");
  const css = `
    .lb {
      transform-box: fill-box;
      transform-origin: center;
      animation: lbPop 11s ease-out infinite backwards;
    }
    ${bDelays}
    @keyframes lbPop {
      0% { opacity: 0; transform: scale(0.2); }
      5%, 82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0; transform: scale(0.25); }
    }
    .lc {
      animation: lcIn 11s ease-out infinite backwards;
      animation-delay: ${(idx * 0.14).toFixed(2)}s;
    }
    @keyframes lcIn {
      0% { opacity: 0; transform: translateX(-6px); }
      6%, 82% { opacity: 1; transform: translateX(0); }
      89%, 100% { opacity: 0; }
    }
  `;
  const handleSize = link.handle.length > 18 ? 11 : 12.5;
  const body = `
    ${bar}
    <g class="lc">
      ${renderIcon(link.icon, t.text, 30, 40, 29)}
      <text x="86" y="40" font-size="17" font-weight="700" fill="${t.text}">${esc(link.label)}</text>
      <text x="86" y="61" font-size="${handleSize}" fill="${t.secondary}">${esc(link.handle)}</text>
    </g>
  `;
  return svgWrap({
    width: W,
    height: H,
    title: `${link.label} — ${link.handle}`,
    theme,
    regularText: link.handle,
    boldText: link.label,
    css,
    body,
  });
}

// ---------- Card 9: Footer (1280 x 88) ----------
async function renderFooter(theme) {
  const W = 1280;
  const H = 88;
  const t = config.theme[theme];
  const barCount = 30;
  const barX = 296;
  const barStep = 23.5;
  const barSq = [];
  for (let i = 0; i < barCount; i++) {
    const fill = t.squares[1 + Math.min(3, Math.floor((i / (barCount - 1)) * 4))];
    barSq.push(
      `<rect x="${barX + i * barStep}" y="36" width="16" height="16" rx="3.5" fill="${t.squares[0]}"/>`,
      `<rect class="fp f${i}" x="${barX + i * barStep}" y="36" width="16" height="16" rx="3.5" fill="${fill}"/>`,
    );
  }
  const fDelays = Array.from({ length: barCount }, (_, i) => `.f${i}{animation-delay:${(i * 0.055).toFixed(2)}s}`).join("\n");
  const css = `
    .fp {
      transform-box: fill-box;
      transform-origin: center;
      animation: fpPop 11.5s ease-out infinite backwards;
    }
    ${fDelays}
    @keyframes fpPop {
      0% { opacity: 0; transform: scale(0.3); }
      4%, 82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .done {
      animation: doneIn 11.5s ease-out infinite backwards;
    }
    @keyframes doneIn {
      0%, 15% { opacity: 0; transform: translateX(8px); }
      20%, 82% { opacity: 1; transform: translateX(0); }
      89%, 100% { opacity: 0; }
    }
  `;
  const body = `
    <text x="48" y="49" font-size="16" font-weight="700" fill="${t.squares[3]}">$</text>
    <text x="68" y="49" font-size="15.5" font-weight="400" fill="${t.text}">git push origin main</text>
    ${barSq.join("")}
    <text class="done" x="${W - 48}" y="49" text-anchor="end" font-size="14.5" font-weight="700" fill="${t.squares[3]}">Everything up-to-date</text>
  `;
  return svgWrap({
    width: W,
    height: H,
    title: "git push origin main — Everything up-to-date",
    theme,
    regularText: "git push origin main",
    boldText: "$Everything up-to-date",
    css,
    body,
  });
}

// ---------- README generator ----------
function picture(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${width}"></picture>`;
}

function buildReadme() {
  const projLinks = config.projects
    .map((p) => `<a href="${esc(p.url)}">${picture(`project-${slugify(p.name)}`, `${p.name}: ${p.description}`, "49%")}</a>`)
    .join(" ");
  const linkBtns = config.links
    .map((l) => `<a href="${esc(l.url)}">${picture(`link-${slugify(l.label)}`, `${l.label}: ${l.handle}`, "23%")}</a>`)
    .join(" ");

  return `<p align="center">
  ${picture("header", `${config.name} — ${config.role}`, "100%")}
</p>

<p align="center">
  ${picture("about", "About — git log graph", "100%")}
</p>

<p align="center">
  ${picture("stack", `Tech stack — ${config.stack.length} tools`, "100%")}
</p>

<p align="center">
  ${picture("stats", `GitHub stats${ghData.isSample ? " (Sample data)" : ""}`, "49%")} ${picture("languages", `Top languages${ghData.isSample ? " (Sample data)" : ""}`, "49%")}
</p>

<p align="center">
  ${picture("streak", `Contribution graph and streak${ghData.isSample ? " (Sample data)" : ""}`, "100%")}
</p>

<p align="center">
  ${picture("projects-heading", "Projects", "100%")}
</p>

<p align="center">
  ${projLinks}
</p>

<p align="center">
  ${linkBtns}
</p>

<p align="center">
  ${picture("footer", "git push origin main — Everything up-to-date", "100%")}
</p>
`;
}

// ---------- Render all ----------
await mkdir(outDir, { recursive: true });
const written = [];

for (const theme of ["light", "dark"]) {
  const cards = [
    ["header", await renderHeader(theme)],
    ["about", await renderAbout(theme)],
    ["stack", await renderStack(theme)],
    ["stats", await renderStats(theme)],
    ["languages", await renderLanguages(theme)],
    ["streak", await renderStreak(theme)],
    ["projects-heading", await renderProjectsHeading(theme)],
    ...await Promise.all(config.projects.map(async (p, i) => [`project-${slugify(p.name)}`, await renderProject(p, i, theme)])),
    ...await Promise.all(config.links.map(async (l, i) => [`link-${slugify(l.label)}`, await renderLink(l, i, theme)])),
    ["footer", await renderFooter(theme)],
  ];
  for (const [name, svg] of cards) {
    const file = resolve(outDir, `${name}-${theme}.svg`);
    await writeFile(file, svg, "utf8");
    written.push(`${name}-${theme}.svg (${Math.round(svg.length / 1024)} KB)`);
  }
}

await writeFile(resolve(root, "README.md"), buildReadme(), "utf8");
console.log(`Rendered ${written.length} SVGs (data: ${ghData.isSample ? "SAMPLE" : "LIVE"}) and wrote README.md`);
for (const line of written) console.log("  " + line);
