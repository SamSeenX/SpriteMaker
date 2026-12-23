# CHANGELOG.md

## [1.2.0] - 2026-12-23

### Added
- Quick prev/next active frame buttons (`< ,` / `. >`) in the timeline plus `,` and `.` keyboard shortcuts.
- Flip Horizontal and Flip Vertical buttons for the active frame.
- Shape drawing tools: Line (`L`), Rectangle (`R`), and Circle (`C`) with live drag preview.
- Pure-JS animated GIF89a export and game-engine Atlas JSON export in the Export modal.
- IndexedDB autosave with `localStorage` fallback for large multi-frame sprite sheets.
- Node built-in unit tests (`npm test`) covering layout packing, flood fill, alpha, shifts, flips, and shapes.

## [1.1.1] - 2026-12-23

### Added
- Inline SVG tool icons with shortcut badges (`B`, `E`, `G`, `I`).
- Timeline playhead indicator synced with the live animation previewer.
- Full-window drag-and-drop visual overlay for importing sprite sheets.
- Canvas status bar shortcut hints, hover micro-transitions, and `focus-visible` outlines.

## [1.1.0] - 2026-12-23

### Added
- Brush opacity slider (10% to 100%) for painting semi-transparent shadows directly.
- Auto-extracted color palette when importing sprite sheets.
- Arrow-key frame pixel nudge (wraps edges cleanly with undo support).
- Drag-and-drop image import anywhere on the window with auto-detection.
- Loop vs Ping-Pong (Bounce) playback mode and From/To frame range controls.
- Dual-frame Onion Skin showing previous and next frames.
- Export Sprite Sheet modal with Original Layout, Optimal Grid, Horizontal Strip, 1x/2x/4x/8x scaling, and Project JSON save/load.

### Changed
- Optimized timeline rendering to update only the active frame thumbnail during drawing instead of rebuilding all thumbnails.
- Stopped the preview `requestAnimationFrame` loop when paused or showing a single frame.

## [1.0.1] - 2026-12-23

### Added
- Saved imported sprite sheet layout metadata (`cols`, `rows`, `offsetX`, `offsetY`, `spacingX`, `spacingY`, `sheetW`, `sheetH`) so exporting preserves the original input layout (and expands rows cleanly if extra frames are added).
- Added optimal near-square grid packing (`src/utils/sheet-layout.js`) for exporting sheets created from scratch in the app instead of forcing a single strip.

### Fixed
- Preserved per-pixel alpha when slicing imported sprite sheets so semi-transparent pixels like shadows are no longer flattened to solid black.

## [1.0.0] - 2026-12-22

### Added
- Initial scaffold with Vite, vanilla ES6 modules, and custom CSS.
- Minimalistic dark studio UI with 5-color token palette.
- Pixel editor with Pencil, Eraser, Fill Bucket, Eyedropper, Mirror X/Y, Grid overlay, and Undo/Redo.
- Multi-frame timeline with add, duplicate, delete, reorder, and Onion Skin toggle.
- Live animation previewer with configurable frame size (W x H), FPS (1 to 24), play/pause, and zoom.
- PNG sprite sheet import (auto-detects transparent gutters or repeating grid dimensions, with live slice overlay and editable Frame W/H, Cols/Rows, Offset X/Y, Gap X/Y, and FPS) and PNG frame / horizontal strip export.
- LocalStorage autosave, custom modal, toast notifications, HTML sanitizer, and global ErrorBoundary.
