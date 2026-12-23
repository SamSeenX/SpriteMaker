# RULES.md

- Every `.js` and `.css` file must remain under 200 lines. Split proactively near 180 lines.
- Use Vite + plain ES6 modules + custom CSS only. Do not add UI or CSS frameworks.
- Never use native `alert()`, `confirm()`, or `prompt()`. Use the custom modal/toast components.
- Sanitize any dynamic string inserted into HTML with `src/utils/sanitize.js`.
- Keep global runtime errors handled via `src/core/error-boundary.js`.
- Keep pixel canvases crisp using `imageSmoothingEnabled = false` and `image-rendering: pixelated`.
