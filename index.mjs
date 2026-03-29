#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════
//  claude-code-vitals — Zero-dependency statusline for Claude Code
//  https://github.com/AhmadHassanSahi/claude-code-vitals
//  License: MIT
// ══════════════════════════════════════════════════════════════════

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, statSync } from 'fs';
import { tmpdir, homedir } from 'os';
import { join, basename } from 'path';

// ══════════════════════════════════════════════════════════════════
//  THEMES
//  Each theme provides 17 named colors as [R, G, B] arrays.
//  To add a theme: copy an existing block, change the values.
//  See CONTRIBUTING.md for the full guide.
// ══════════════════════════════════════════════════════════════════

const THEMES = {
  'catppuccin-mocha': {
    text:    [205, 214, 244], subtext: [166, 173, 200],
    dim:     [147, 153, 178], border:  [88,  91,  112],
    track:   [49,  50,  68 ], surface: [17,  17,  27 ],
    overlay: [108, 112, 134],
    accent:  [180, 190, 254], blue:    [137, 180, 250],
    cyan:    [116, 199, 236], teal:    [148, 226, 213],
    green:   [166, 227, 161], yellow:  [249, 226, 175],
    orange:  [250, 179, 135], red:     [243, 139, 168],
    purple:  [203, 166, 247], pink:    [245, 194, 231],
    rose:    [242, 205, 205],
  },
  'tokyo-night': {
    text:    [192, 202, 245], subtext: [169, 177, 214],
    dim:     [86,  95,  137], border:  [59,  66,  97 ],
    track:   [36,  40,  59 ], surface: [26,  27,  38 ],
    overlay: [86,  95,  137],
    accent:  [122, 162, 247], blue:    [122, 162, 247],
    cyan:    [125, 207, 255], teal:    [115, 218, 202],
    green:   [158, 206, 106], yellow:  [224, 175, 104],
    orange:  [255, 158, 100], red:     [247, 118, 142],
    purple:  [187, 154, 247], pink:    [255, 121, 198],
    rose:    [218, 175, 186],
  },
  'dracula': {
    text:    [248, 248, 242], subtext: [189, 191, 207],
    dim:     [98,  114, 164], border:  [68,  71,  90 ],
    track:   [52,  55,  70 ], surface: [40,  42,  54 ],
    overlay: [98,  114, 164],
    accent:  [189, 147, 249], blue:    [139, 233, 253],
    cyan:    [139, 233, 253], teal:    [80,  250, 123],
    green:   [80,  250, 123], yellow:  [241, 250, 140],
    orange:  [255, 184, 108], red:     [255, 85,  85 ],
    purple:  [189, 147, 249], pink:    [255, 121, 198],
    rose:    [255, 158, 178],
  },
  'nord': {
    text:    [236, 239, 244], subtext: [216, 222, 233],
    dim:     [76,  86,  106], border:  [67,  76,  94 ],
    track:   [59,  66,  82 ], surface: [46,  52,  64 ],
    overlay: [76,  86,  106],
    accent:  [136, 192, 208], blue:    [129, 161, 193],
    cyan:    [136, 192, 208], teal:    [143, 188, 187],
    green:   [163, 190, 140], yellow:  [235, 203, 139],
    orange:  [208, 135, 112], red:     [191, 97,  106],
    purple:  [180, 142, 173], pink:    [180, 142, 173],
    rose:    [208, 135, 112],
  },
  'gruvbox-dark': {
    text:    [235, 219, 178], subtext: [213, 196, 161],
    dim:     [146, 131, 116], border:  [102, 92,  84 ],
    track:   [60,  56,  54 ], surface: [40,  40,  40 ],
    overlay: [146, 131, 116],
    accent:  [131, 165, 152], blue:    [131, 165, 152],
    cyan:    [142, 192, 124], teal:    [142, 192, 124],
    green:   [184, 187, 38 ], yellow:  [250, 189, 47 ],
    orange:  [254, 128, 25 ], red:     [251, 73,  52 ],
    purple:  [211, 134, 155], pink:    [211, 134, 155],
    rose:    [211, 134, 155],
  },
};

// ══════════════════════════════════════════════════════════════════
//  CONFIGURATION
// ══════════════════════════════════════════════════════════════════

const DEFAULT_CONFIG = {
  theme: 'catppuccin-mocha',
  bar:   { style: 'slider', width: 22 },
  sections: { account: true, identity: true, gauges: true, metrics: true, tips: true },
  gauges:   { fiveHour: true, weekly: true, context: true },
  metrics:  { cost: true, duration: true, tokens: true, cache: true, lines: true },
  thresholds: { warning: 50, critical: 80 },
  tips: { enabled: true, builtIn: true, custom: [] },
};

function mergeDeep(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      mergeDeep(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

function loadConfig() {
  const paths = [
    process.env.CLAUDE_VITALS_CONFIG,
    join(homedir(), '.claude', 'vitals.config.json'),
  ].filter(Boolean);
  for (const p of paths) {
    try {
      const raw = JSON.parse(readFileSync(p, 'utf8'));
      return mergeDeep(JSON.parse(JSON.stringify(DEFAULT_CONFIG)), raw);
    } catch {}
  }
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

function resolveTheme(cfg) {
  if (typeof cfg.theme === 'object' && cfg.theme.text) return cfg.theme;
  return THEMES[cfg.theme] || THEMES['catppuccin-mocha'];
}

// ══════════════════════════════════════════════════════════════════
//  ANSI HELPERS
// ══════════════════════════════════════════════════════════════════

const ESC = '\x1b[';
const RS = `${ESC}0m`;
const BD = `${ESC}1m`;
const fg = (r, g, b) => `${ESC}38;2;${r};${g};${b}m`;
const fgc = c => fg(...c);

// ══════════════════════════════════════════════════════════════════
//  DATA FORMATTING
// ══════════════════════════════════════════════════════════════════

function fmtDur(ms) {
  if (!ms || ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

function fmtCost(usd) {
  if (!usd || usd <= 0) return '$0.00';
  return usd < 0.01 ? `$${usd.toFixed(4)}` : usd < 1 ? `$${usd.toFixed(3)}` : `$${usd.toFixed(2)}`;
}

function fmtTok(n) {
  if (!n) return '0';
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`;
}

function fmtReset(epochSec, friendly) {
  if (!epochSec) return '';
  const d = new Date(epochSec * 1000);
  const rem = d.getTime() - Date.now();
  if (rem <= 0) return 'now';
  if (friendly) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const h = d.getHours() % 12 || 12;
    return `${days[d.getDay()]} ${h}:${d.getMinutes().toString().padStart(2, '0')} ${d.getHours() >= 12 ? 'PM' : 'AM'}`;
  }
  const h = Math.floor(rem / 3.6e6);
  const m = Math.floor((rem % 3.6e6) / 6e4);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ══════════════════════════════════════════════════════════════════
//  DATA SOURCES
// ══════════════════════════════════════════════════════════════════

function readStdin() {
  try { return JSON.parse(readFileSync(0, 'utf8')); } catch { return null; }
}

function getAccount() {
  try {
    const conf = JSON.parse(readFileSync(join(homedir(), '.claude.json'), 'utf8'));
    const a = conf.oauthAccount;
    if (!a) return null;
    const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
    let sub = null;
    try {
      const creds = JSON.parse(readFileSync(join(configDir, '.credentials.json'), 'utf8'));
      sub = creds.claudeAiOauth?.subscriptionType || null;
    } catch {}
    return { name: a.displayName, email: a.emailAddress, sub };
  } catch { return null; }
}

const GIT_CACHE = join(tmpdir(), 'claude-vitals-git.json');

function getGitInfo(cwd) {
  // 5-second file-based cache to avoid repeated git subprocess spawns
  try {
    if (Date.now() - statSync(GIT_CACHE).mtimeMs < 5000) {
      const c = JSON.parse(readFileSync(GIT_CACHE, 'utf8'));
      if (c.cwd === cwd) return c.data;
    }
  } catch {}
  try {
    const o = { cwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 3000 };
    const branch = execSync('git rev-parse --abbrev-ref HEAD 2>/dev/null', o).trim();
    let status = '';
    try {
      const st = execSync('git status --porcelain 2>/dev/null', o).trim();
      status = !st ? ' \u2713' : (st.includes('UU') || st.includes('AA')) ? ' \u26A0' : ' \u25CF';
    } catch {}
    let tracking = '';
    try {
      const ab = execSync('git rev-list --left-right --count HEAD...@{upstream} 2>/dev/null', o).trim();
      const [a, b] = ab.split(/\s+/).map(Number);
      if (a > 0) tracking += ` \u2191${a}`;
      if (b > 0) tracking += ` \u2193${b}`;
    } catch {}
    const data = { branch, status, tracking };
    try { writeFileSync(GIT_CACHE, JSON.stringify({ cwd, data })); } catch {}
    return data;
  } catch { return null; }
}

// ══════════════════════════════════════════════════════════════════
//  BAR RENDERERS
// ══════════════════════════════════════════════════════════════════

function lerp(a, b, t) {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}

function gradientColor(frac, T) {
  if (frac <= 0.5) return lerp(T.green, T.yellow, frac * 2);
  return lerp(T.yellow, T.red, (frac - 0.5) * 2);
}

function usageColor(pct, cfg, T) {
  if (pct < cfg.thresholds.warning) return T.green;
  if (pct < cfg.thresholds.critical) return T.yellow;
  return T.red;
}

// Style: slider — ━━━━━━●──────────
function sliderBar(pct, w, T) {
  pct = Math.max(0, Math.min(100, pct || 0));
  const pos = Math.round(pct * (w - 1) / 100);
  let out = '';
  for (let i = 0; i < w; i++) {
    const col = gradientColor(i / (w - 1), T);
    if (i < pos)       out += fgc(col) + '\u2501';
    else if (i === pos) out += fgc(col) + BD + '\u25CF' + RS;
    else               out += fgc(T.border) + '\u2500';
  }
  return out + RS;
}

// Style: blocks — ████████▍──────
function blockBar(pct, w, T) {
  pct = Math.max(0, Math.min(100, pct || 0));
  const exact = pct * w / 100;
  const full = Math.floor(exact);
  const frac = exact - full;
  const P = [' ', '\u258F', '\u258E', '\u258D', '\u258C', '\u258B', '\u258A', '\u2589'];
  let out = '';
  for (let i = 0; i < full; i++) out += fgc(gradientColor(i / Math.max(w - 1, 1), T)) + '\u2588';
  if (full < w) {
    const fi = Math.round(frac * 8);
    if (fi >= 8) {
      out += fgc(gradientColor(full / Math.max(w - 1, 1), T)) + '\u2588';
      for (let i = full + 1; i < w; i++) out += fgc(T.track) + '\u2500';
    } else if (fi > 0) {
      out += fgc(gradientColor(full / Math.max(w - 1, 1), T)) + P[fi];
      for (let i = full + 1; i < w; i++) out += fgc(T.track) + '\u2500';
    } else {
      for (let i = full; i < w; i++) out += fgc(T.track) + '\u2500';
    }
  }
  return out + RS;
}

function renderBar(pct, cfg, T) {
  const w = cfg.bar.width;
  return cfg.bar.style === 'blocks' ? blockBar(pct, w, T) : sliderBar(pct, w, T);
}

function waitBar(w, T) {
  let out = '';
  for (let i = 0; i < w; i++) out += fgc(i % 2 ? T.border : T.track) + '\u2500';
  return out + RS;
}

// ══════════════════════════════════════════════════════════════════
//  GAUGE RENDERERS
// ══════════════════════════════════════════════════════════════════

function gauge(label, pct, info, accent, cfg, T) {
  const lbl = fgc(accent) + BD + label.padEnd(9) + RS;
  const bar = renderBar(pct, cfg, T);
  const col = usageColor(pct, cfg, T);
  const pc  = fgc(col) + BD + `${pct}%`.padStart(4) + RS;
  const ext = info ? `   ${fgc(T.subtext)}${info}${RS}` : '';
  return `  ${lbl}  ${bar}  ${pc}${ext}`;
}

function waitGauge(label, accent, cfg, T) {
  const lbl = fgc(accent) + BD + label.padEnd(9) + RS;
  const bar = waitBar(cfg.bar.width, T);
  return `  ${lbl}  ${bar}  ${fgc(T.overlay)} \u00B7\u00B7${RS}`;
}

// ══════════════════════════════════════════════════════════════════
//  TIP ENGINE
//  Built-in tips are priority 0-30. Custom tips default to 15.
//  Lowest priority number wins (shown first).
// ══════════════════════════════════════════════════════════════════

function evaluateCondition(when, vars) {
  const OPS = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '==': (a, b) => a == b, '!=': (a, b) => a != b };
  return Object.entries(when).every(([key, cond]) => {
    const val = vars[key];
    if (val === undefined || val === null) return false;
    return Object.entries(cond).every(([op, thr]) => OPS[op]?.(val, thr) ?? false);
  });
}

function interpolate(msg, vars) {
  return msg.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '?');
}

function collectTips(vars, cfg, T) {
  const tips = [];
  const W = cfg.thresholds.warning;
  const C = cfg.thresholds.critical;

  // ── Built-in tips ──
  if (cfg.tips.builtIn) {
    if (vars.exceeds_200k)
      tips.push([0, T.red, '\u26A0', 'Context exceeds 200K \u2014 responses may degrade. Run /compact or start a new session.']);
    if (vars.context_pct >= 90)
      tips.push([1, T.red, '\u26A0', `Context ${vars.context_pct}% full \u2014 auto-compression soon. Consider /compact to free space.`]);
    if (vars.five_hour_pct >= 90)
      tips.push([2, T.red, '\u23F3', `5-hour limit at ${vars.five_hour_pct}% \u2014 resets ${vars.five_hour_reset}. Pace your prompts or wait.`]);
    if (vars.seven_day_pct >= 90)
      tips.push([3, T.red, '\u23F3', `Weekly limit at ${vars.seven_day_pct}% \u2014 resets ${vars.seven_day_reset}. Consider batching tasks.`]);

    if (vars.context_pct >= C && vars.context_pct < 90)
      tips.push([10, T.yellow, '\u25CB', `Context at ${vars.context_pct}% \u2014 getting heavy. Good time to /compact.`]);
    if (vars.five_hour_pct >= C && vars.five_hour_pct < 90)
      tips.push([11, T.yellow, '\u25CB', `5-hour usage at ${vars.five_hour_pct}% \u2014 resets ${vars.five_hour_reset}. You have some room.`]);
    if (vars.cache_rate >= 0 && vars.cache_rate < 40)
      tips.push([12, T.yellow, '\u25CB', `Cache hit rate low (${vars.cache_rate}%) \u2014 large context changes are causing re-reads.`]);
    if (vars.cost >= 10)
      tips.push([13, T.yellow, '\u25CB', `Session cost at ${fmtCost(vars.cost)} \u2014 consider if a cheaper model fits your task.`]);

    if (vars.lines_changed >= 200 && vars.has_uncommitted)
      tips.push([20, T.cyan, '\u25CB', `${vars.lines_changed} lines changed with uncommitted work \u2014 consider committing.`]);
    if (vars.context_pct >= W && vars.context_pct < C)
      tips.push([21, T.blue, '\u00B7', `Context halfway \u2014 ${vars.context_remaining} tokens left. Running fine.`]);
    if (vars.cache_rate >= 90)
      tips.push([30, T.green, '\u2713', `Cache efficiency excellent (${vars.cache_rate}%) \u2014 fast responses, low overhead.`]);
  }

  // ── Custom tips from config ──
  for (const rule of cfg.tips.custom || []) {
    if (evaluateCondition(rule.when || {}, vars)) {
      const level = rule.level || 'info';
      const col = level === 'critical' ? T.red : level === 'warning' ? T.yellow : level === 'success' ? T.green : T.blue;
      const icon = level === 'critical' ? '\u26A0' : level === 'success' ? '\u2713' : '\u25CB';
      tips.push([rule.priority ?? 15, col, icon, interpolate(rule.message || '', vars)]);
    }
  }

  return tips;
}

// ══════════════════════════════════════════════════════════════════
//  MAIN
// ══════════════════════════════════════════════════════════════════

function main() {
  const cfg = loadConfig();
  const T = resolveTheme(cfg);
  const d = readStdin();
  if (!d) { console.log('No data'); return; }

  const SEP = ` ${fgc(T.border)}\u2502${RS} `;
  const DOT = ` ${fgc(T.border)}\u00B7${RS} `;
  const row = items => `  ${items.join(SEP)}`;

  // ── Extract data ──
  const account  = getAccount();
  const model    = d.model?.display_name || d.model?.id || '?';
  const cwd      = d.workspace?.current_dir || d.cwd || '';
  const projDir  = d.workspace?.project_dir || '';
  const dir      = basename(cwd) || cwd;
  const ver      = d.version || '';
  const style    = d.output_style?.name;
  const vim      = d.vim?.mode;
  const agent    = d.agent?.name;
  const wt       = d.worktree;
  const rl       = d.rate_limits;
  const ctxPct   = Math.round(d.context_window?.used_percentage ?? 0);
  const ctxSize  = d.context_window?.context_window_size ?? 200000;
  const ctxRem   = ctxSize - Math.round(ctxSize * (ctxPct || 0) / 100);
  const inTok    = d.context_window?.total_input_tokens ?? 0;
  const outTok   = d.context_window?.total_output_tokens ?? 0;
  const curUsage = d.context_window?.current_usage;
  const cacheRead   = curUsage?.cache_read_input_tokens ?? 0;
  const cacheCreate = curUsage?.cache_creation_input_tokens ?? 0;
  const cacheInput  = curUsage?.input_tokens ?? 0;
  const cacheTotal  = cacheRead + cacheCreate + cacheInput;
  const cacheRate   = cacheTotal > 0 ? Math.round(cacheRead / cacheTotal * 100) : -1;
  const cost     = d.cost?.total_cost_usd ?? 0;
  const dur      = d.cost?.total_duration_ms ?? 0;
  const apiDur   = d.cost?.total_api_duration_ms ?? 0;
  const added    = d.cost?.total_lines_added ?? 0;
  const removed  = d.cost?.total_lines_removed ?? 0;
  const over200k = d.exceeds_200k_tokens;
  const fhPct    = rl?.five_hour?.used_percentage ?? -1;
  const sdPct    = rl?.seven_day?.used_percentage ?? -1;
  const git      = getGitInfo(cwd);

  const lines = [];

  // ── Account row ──
  if (cfg.sections.account && account) {
    const parts = [];
    if (account.name) parts.push(`${fgc(T.text)}${BD}${account.name}${RS}`);
    if (account.email) parts.push(`${fgc(T.dim)}${account.email}${RS}`);
    if (parts.length) lines.push(`  ${parts.join(DOT)}`);
    lines.push('');
  }

  // ── Identity row ──
  if (cfg.sections.identity) {
    const id = [];
    id.push(`${fgc(T.accent)}${BD}${model}${RS}`);
    if (account?.sub) {
      const label = account.sub.charAt(0).toUpperCase() + account.sub.slice(1);
      id.push(`${fgc(T.yellow)}${BD}${label}${RS}`);
    }
    if (git) id.push(`${fgc(T.purple)}\uE0A0 ${git.branch}${git.status}${git.tracking}${RS}`);
    if (wt) id.push(`${fgc(T.pink)}${wt.name}${RS}`);
    if (projDir && projDir !== cwd) {
      id.push(`${fgc(T.cyan)}${basename(projDir)}${RS} ${fgc(T.border)}\u2192${RS} ${fgc(T.blue)}${dir}${RS}`);
    } else {
      id.push(`${fgc(T.blue)}${dir}${RS}`);
    }
    if (ver) id.push(`${fgc(T.dim)}v${ver}${RS}`);
    if (style && style !== 'default') id.push(`${fgc(T.teal)}${style}${RS}`);
    if (agent) id.push(`${fgc(T.orange)}${agent}${RS}`);
    if (vim) id.push(`${fgc(vim === 'INSERT' ? T.green : T.yellow)}${BD}${vim}${RS}`);
    lines.push(row(id));
    lines.push('');
  }

  // ── Gauge rows ──
  if (cfg.sections.gauges) {
    const fh = rl?.five_hour;
    if (cfg.gauges.fiveHour) {
      lines.push(fh?.used_percentage != null
        ? gauge('5-Hour', Math.round(fh.used_percentage), `resets ${fmtReset(fh.resets_at)}`, T.orange, cfg, T)
        : waitGauge('5-Hour', T.orange, cfg, T));
    }
    const sd = rl?.seven_day;
    if (cfg.gauges.weekly) {
      lines.push(sd?.used_percentage != null
        ? gauge('Weekly', Math.round(sd.used_percentage), fmtReset(sd.resets_at, true), T.purple, cfg, T)
        : waitGauge('Weekly', T.purple, cfg, T));
    }
    if (cfg.gauges.context) {
      lines.push(gauge('Context', ctxPct, `${fmtTok(ctxRem)} left of ${Math.round(ctxSize / 1000)}K`, T.blue, cfg, T));
    }
    lines.push('');
  }

  // ── Metrics row ──
  if (cfg.sections.metrics) {
    const met = [];
    if (cfg.metrics.cost) met.push(`${fgc(T.green)}${BD}${fmtCost(cost)}${RS}`);
    if (cfg.metrics.duration) {
      let label = fmtDur(dur);
      if (apiDur > 0) label += ` (API ${fmtDur(apiDur)})`;
      met.push(`${fgc(T.cyan)}${label}${RS}`);
    }
    if (cfg.metrics.tokens) met.push(`${fgc(T.teal)}\u2191${fmtTok(inTok)} \u2193${fmtTok(outTok)}${RS}`);
    if (cfg.metrics.cache && cacheRate >= 0) {
      const cc = usageColor(100 - cacheRate, cfg, T); // invert: high cache = good
      met.push(`${fgc(cc)}cache ${cacheRate}%${RS}`);
    }
    if (cfg.metrics.lines && (added > 0 || removed > 0)) {
      met.push(`${fgc(T.rose)}+${added} \u2212${removed}${RS}`);
    }
    if (over200k) met.push(`${fgc(T.red)}${BD}\u26A0 >200K${RS}`);
    if (met.length) lines.push(row(met));
  }

  // ── Smart tip ──
  if (cfg.sections.tips && cfg.tips.enabled) {
    const vars = {
      context_pct: ctxPct,
      context_remaining: fmtTok(ctxRem),
      context_size_k: Math.round(ctxSize / 1000),
      five_hour_pct: fhPct >= 0 ? Math.round(fhPct) : -1,
      five_hour_reset: fmtReset(rl?.five_hour?.resets_at),
      seven_day_pct: sdPct >= 0 ? Math.round(sdPct) : -1,
      seven_day_reset: fmtReset(rl?.seven_day?.resets_at, true),
      cost,
      duration_min: Math.round(dur / 60000),
      lines_changed: added + removed,
      has_uncommitted: git?.status?.includes('\u25CF') || false,
      input_tokens_k: Math.round(inTok / 1000),
      output_tokens_k: Math.round(outTok / 1000),
      cache_rate: cacheRate,
      exceeds_200k: !!over200k,
    };
    const tips = collectTips(vars, cfg, T);
    if (tips.length) {
      tips.sort((a, b) => a[0] - b[0]);
      const [, col, icon, msg] = tips[0];
      lines.push('');
      lines.push(`  ${fgc(col)}${icon}${RS} ${fgc(T.subtext)}${msg}${RS}`);
    }
  }

  console.log(lines.join('\n'));
}

main();
