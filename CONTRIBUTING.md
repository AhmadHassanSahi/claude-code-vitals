# Contributing to claude-code-vitals

Thanks for your interest! This project is intentionally minimal — contributions should keep it that way.

## Principles

- **Zero runtime dependencies** — `index.mjs` must stay self-contained
- **Fast** — no network calls, no async, no heavy computation
- **Single file runtime** — all runtime code lives in `index.mjs`
- **Configurable** — new features should be toggleable via config

## How to add a theme

Themes are objects in the `THEMES` constant in `index.mjs`. Each theme provides 17 named colors as `[R, G, B]` arrays.

### Steps

1. Find the `THEMES` object in `index.mjs`
2. Add your theme:

```javascript
'my-theme': {
  text:    [R, G, B],  // Primary text
  subtext: [R, G, B],  // Secondary text
  dim:     [R, G, B],  // Labels, version, muted text
  border:  [R, G, B],  // Separators (│), empty bar track
  track:   [R, G, B],  // Bar track background (darker than border)
  surface: [R, G, B],  // Darkest shade (backgrounds)
  overlay: [R, G, B],  // Waiting state, dots
  accent:  [R, G, B],  // Primary accent (model name)
  blue:    [R, G, B],  // Directory, context gauge
  cyan:    [R, G, B],  // Duration metric, info elements
  teal:    [R, G, B],  // Token metric, output style
  green:   [R, G, B],  // Success, low usage, cost
  yellow:  [R, G, B],  // Warning, moderate usage, subscription tier
  orange:  [R, G, B],  // 5-hour gauge, agent name
  red:     [R, G, B],  // Danger, high usage, critical tips
  purple:  [R, G, B],  // Git branch, weekly gauge
  pink:    [R, G, B],  // Worktree
  rose:    [R, G, B],  // Lines changed metric
},
```

3. Add the theme name to `install.mjs` in `listThemes()`
4. Test: `echo '{"model":{"display_name":"Test"},...}' | node index.mjs`
5. Submit a PR with the theme name in the title: `feat: add solarized-dark theme`

### Tips for good themes

- Start from a published color scheme (link the source in your PR)
- Make sure `track` is visibly darker than `border` (the bar gradient needs contrast)
- Test with 0%, 50%, and 100% values to check the gradient looks good
- Test the waiting gauge state too

## How to add a metric

Metrics appear in the bottom row. Each is a colored text segment.

### Steps

1. Find the `// ── Metrics row ──` section in `main()`
2. Add your metric:

```javascript
if (cfg.metrics.myMetric) {
  met.push(`${fgc(T.cyan)}my-label ${value}${RS}`);
}
```

3. Add the config toggle in `DEFAULT_CONFIG.metrics`:

```javascript
metrics: { cost: true, duration: true, ..., myMetric: true },
```

4. Update `config.default.json` with the new field
5. Update `README.md` metrics table

## How to add a tip rule

Built-in tips live in the `collectTips()` function.

### Steps

1. Find `collectTips()` in `index.mjs`
2. Add your tip in the appropriate priority range:
   - `0-9`: Critical (red ⚠)
   - `10-19`: Warning (yellow ○)
   - `20-29`: Info (blue ○)
   - `30-39`: Success (green ✓)

```javascript
if (vars.my_condition >= 80)
  tips.push([12, T.yellow, '\u25CB', `Descriptive message with ${vars.my_value}.`]);
```

3. If you need a new variable, add it to the `vars` object in `main()`
4. Document the variable in `README.md` under "Available variables"

### Tip guidelines

- Every tip must be **actionable** — tell the user what to do
- Include the relevant number/value in the message
- Use em-dash (—) to separate observation from action

## How to add a bar style

Bar styles are rendering functions that produce a fixed-width colored string.

### Steps

1. Create your bar function following this signature:

```javascript
function myBar(pct, width, T) {
  // pct: 0-100, width: number of terminal cells, T: theme object
  // Must return a string of exactly `width` visible characters
  // Use fgc(T.color) for coloring, RS to reset
  return out + RS;
}
```

2. Add it to the `renderBar()` switch:

```javascript
function renderBar(pct, cfg, T) {
  const w = cfg.bar.width;
  if (cfg.bar.style === 'my-style') return myBar(pct, w, T);
  // ...
}
```

3. Update `README.md` with the new style

## Submitting

1. Fork the repo
2. Create a branch: `feat/my-feature` or `fix/my-fix`
3. Make your changes
4. Test with mock data: `echo '{"model":{"display_name":"Test"},"cwd":"/test","workspace":{"current_dir":"/test"},"version":"1.0.0","output_style":{"name":"default"},"cost":{"total_cost_usd":1.5,"total_duration_ms":60000,"total_api_duration_ms":30000,"total_lines_added":10,"total_lines_removed":5},"context_window":{"total_input_tokens":100000,"total_output_tokens":50000,"context_window_size":200000,"used_percentage":50},"exceeds_200k_tokens":false,"rate_limits":{"five_hour":{"used_percentage":25,"resets_at":9999999999},"seven_day":{"used_percentage":50,"resets_at":9999999999}}}' | node index.mjs`
5. Open a PR with a clear description

## Code style

- No dependencies, no TypeScript, no build step
- Use `const` by default, `let` only when needed
- Short variable names are fine in tight scopes (rendering loops)
- Comment the *why*, not the *what*
