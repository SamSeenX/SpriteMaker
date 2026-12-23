# SpriteMaker

Minimalistic pixel art sprite maker, editor, and live animation previewer built with Vite, vanilla JavaScript (ES6 modules), and custom CSS.

## Quick Start

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Features

- **Pixel Editor**: Pencil, Eraser, Fill Bucket, Eyedropper, Mirror X/Y, Grid overlay, Color Picker with compact palette, and Undo/Redo.
- **Custom Frame Size**: Resize canvas/frames with presets (8x8, 16x16, 32x32, 64x64) or custom W x H dimensions.
- **Animation Timeline**: Add, duplicate, delete, select, and reorder frames with Onion Skin preview.
- **Live Previewer**: Crisp nearest-neighbor playback with adjustable FPS (1 to 24), play/pause, and zoom scale.
- **Sprite Sheet Import/Export**: Import an existing PNG sprite sheet sliced by frame W x H, export the active frame as PNG, or export all frames as a horizontal sprite sheet PNG.
- **Offline Autosave**: Automatically persists project state to `localStorage`.
