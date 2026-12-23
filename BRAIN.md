# BRAIN.md

## Architecture & Tech Stack

- **Stack**: Vite + Vanilla JavaScript (ES6 Modules) + Custom CSS.
- **No Frameworks**: Zero React, Vue, Tailwind, or external UI libraries.
- **Communication**: Decoupled modules using `src/core/event-bus.js`.
- **State**: Centralized store in `src/core/store.js` with `Uint32Array`/hex-string frame arrays (stored as compact hex strings or empty string `""` for transparency) and debounced `localStorage` persistence.

## Module Structure

- `src/core/`: EventBus, ErrorBoundary, state helpers, reactive store.
- `src/utils/`: HTML sanitizer, DOM helpers, pixel ops (flood fill, mirror), sprite sheet PNG import/export.
- `src/components/`: Header, Toolbar, Canvas Editor, Renderer, Animation Previewer, Timeline, Modal, Toast.
- `src/styles/`: Token palette, reset, layout, controls, panels.

## Visual Design Tokens

Compact 5-color studio palette:
- `--bg`: `#111317` (studio canvas background)
- `--surface`: `#1a1d24` (panels and rails)
- `--border`: `#2a2f3a` (crisp 1px dividers)
- `--text`: `#e6edf3` (primary foreground)
- `--muted`: `#8b949e` (secondary labels)
- `--accent`: `#4f9cf9` (active tool and focus highlight)

## Hard Constraints

- Every `.js` and `.css` file stays under 200 lines.
- No `alert()`, `confirm()`, or `prompt()`. Use custom modal and toast components.
- All dynamic HTML passes through `escapeHtml()` before rendering.
- Minimum crisp pixel rendering (`image-rendering: pixelated`) across editor, timeline thumbnails, and previewer.
