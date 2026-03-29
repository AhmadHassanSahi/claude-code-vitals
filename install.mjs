#!/usr/bin/env node
// claude-code-vitals installer
// Usage: npx claude-code-vitals [init|remove|themes]

import { readFileSync, writeFileSync, copyFileSync, unlinkSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HOME = homedir();
const CLAUDE_DIR = join(HOME, '.claude');
const DEST = join(CLAUDE_DIR, 'statusline.mjs');
const SETTINGS = join(CLAUDE_DIR, 'settings.json');
const CONFIG = join(CLAUDE_DIR, 'vitals.config.json');
const SOURCE = join(__dirname, 'index.mjs');
const DEFAULT_CFG = join(__dirname, 'config.default.json');

const G = '\x1b[32m', Y = '\x1b[33m', C = '\x1b[36m', D = '\x1b[2m', R = '\x1b[0m';
const ok = msg => console.log(`  ${G}\u2713${R} ${msg}`);
const warn = msg => console.log(`  ${Y}\u25CB${R} ${msg}`);
const info = msg => console.log(`  ${D}${msg}${R}`);

const STATUSLINE_ENTRY = {
  type: 'command',
  command: `node ${DEST.replace(/\\/g, '/')}`,
  padding: 1,
};

function readJson(p) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

function writeJson(p, data) {
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}

function install(initConfig = false) {
  console.log(`\n  ${C}claude-code-vitals${R}\n`);

  // Copy runtime
  copyFileSync(SOURCE, DEST);
  ok(`Installed statusline to ${D}${DEST}${R}`);

  // Update settings.json
  const settings = readJson(SETTINGS) || {};
  settings.statusLine = STATUSLINE_ENTRY;
  writeJson(SETTINGS, settings);
  ok(`Updated ${D}${SETTINGS}${R}`);

  // Optional: create config
  if (initConfig) {
    if (existsSync(CONFIG)) {
      warn(`Config already exists at ${D}${CONFIG}${R} (skipped)`);
    } else {
      copyFileSync(DEFAULT_CFG, CONFIG);
      ok(`Created config at ${D}${CONFIG}${R}`);
    }
  }

  console.log(`\n  ${G}Done!${R} Start a new Claude Code session to see it.`);
  if (!initConfig) info(`  Customize: create ${CONFIG}`);
  console.log(`  ${D}Docs: https://github.com/AhmadHassanSahi/claude-code-vitals${R}\n`);
}

function remove() {
  console.log(`\n  ${C}claude-code-vitals${R} ${D}uninstall${R}\n`);

  // Remove from settings
  const settings = readJson(SETTINGS);
  if (settings?.statusLine) {
    delete settings.statusLine;
    writeJson(SETTINGS, settings);
    ok('Removed statusline from settings.json');
  }

  // Delete file
  if (existsSync(DEST)) {
    unlinkSync(DEST);
    ok(`Deleted ${D}${DEST}${R}`);
  }

  console.log(`\n  ${G}Done!${R} Statusline removed.\n`);
}

function listThemes() {
  console.log(`\n  ${C}claude-code-vitals${R} ${D}themes${R}\n`);
  const themes = ['catppuccin-mocha', 'tokyo-night', 'dracula', 'nord', 'gruvbox-dark'];
  for (const t of themes) console.log(`  ${G}\u2022${R} ${t}`);
  console.log(`\n  ${D}Set in ~/.claude/vitals.config.json:${R}`);
  console.log(`  ${D}{ "theme": "tokyo-night" }${R}\n`);
}

// ── CLI ──
const cmd = process.argv[2];
switch (cmd) {
  case 'init':   install(true); break;
  case 'remove':
  case 'uninstall': remove(); break;
  case 'themes': listThemes(); break;
  default:       install(false); break;
}
