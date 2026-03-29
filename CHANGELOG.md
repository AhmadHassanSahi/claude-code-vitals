# Changelog

## 1.0.0 (2026-03-29)

### Features
- Gradient slider bars with per-cell color interpolation (green → yellow → red)
- Block bar alternative with sub-cell fractional precision
- Smart contextual tips with priority-based display
- Custom tip rules via JSON config
- 5 built-in themes: Catppuccin Mocha, Tokyo Night, Dracula, Nord, Gruvbox Dark
- Inline custom theme support
- Configurable sections, gauges, metrics, and thresholds
- Account info (display name, email, subscription tier)
- Rate limit gauges synced with `/usage` (from stdin, no API calls)
- Context window gauge with remaining tokens
- Git branch, status, and ahead/behind tracking (5s cache)
- Session metrics: cost, duration, API duration, tokens, cache hit rate, lines changed
- `>200K` token warning
- Worktree, agent, vim mode, and output style display
- Project dir breadcrumb when cwd differs from project root
- One-command install via `npx claude-code-vitals`
- Zero runtime dependencies
