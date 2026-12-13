# Totality 🌘

A light and dark switch by [CipherLaw](https://www.cipher.law/) that sweeps a solar eclipse across the page. Tap for a continuous transition, or drag to move the shadow yourself. Hold the lens halfway to catch the diamond ring.

**[Try the interactive demo →](https://cipherlaw.github.io/totality/)** · [See it on cipher.law](https://www.cipher.law/)

[![Open the live demo. Totality at the midpoint, with a diamond of light on the switch and a gold arc across the page.](preview.png)](https://cipherlaw.github.io/totality/)

## Add it to a page

Copy [totality.js](totality.js), [totality.css](totality.css) and the button from [totality.html](totality.html). No build step, framework, external assets or runtime dependencies are required.

Load the script synchronously in the head so the first paint follows the device or session preference. Include the stylesheet, then apply the two color variables to the body. Place the button once, anywhere in the body.

```html
<head>
  <script src="/totality.js" data-key="example" data-sync="tabs"></script>
  <link rel="stylesheet" href="/totality.css">
  <style>
    body {
      background: var(--totality-paper);
      color: var(--totality-ink);
    }
  </style>
</head>
<body>
  <!-- Paste the button from totality.html here. -->
</body>
```

For Astro, copy the CSS and JS to `public/` and the HTML to `src/`. Import the markup with `import button from '../totality.html?raw'` in a layout under `src/layouts/`. Use `<script is:inline src="/totality.js" data-key="example" data-sync="tabs"></script>` in the head and `<Fragment set:html={button} />` in the body. The markup should come from your trusted local file.

## Behavior

- Tap, click, Space and Enter switch between light and dark. Dragging follows the pointer. Releasing at the exact midpoint keeps the previous choice. Escape cancels a drag.
- With reduced motion or forced colors, the page skips the animated sweep.
- The initial choice is `system`. A manual choice is stored in session storage under `<data-key>-theme` (default `eclipse-theme`). Optional `data-sync="tabs"` shares choices with other open tabs on the same origin and key via BroadcastChannel. Browsers that restore a previous session may restore its choice.
- `window.totality.get()` returns the selected `choice` and resolved `theme`. Use `window.totality.set('light')`, `window.totality.set('dark')` or `window.totality.set('system')` for an immediate change. System clears the manual choice.
- The document element exposes `data-theme` and `data-theme-choice`. During the gesture the saved choice stays put. The transient colors and shadow follow the lens until the switch settles.

## Styling

Set the palette on the root. Use the two output colors on any opaque sections that should change with the sky. A theme-dependent logo can follow `body[data-sky="day"]` and `body[data-sky="night"]` while the switch moves.

```css
:root {
  --totality-day: #fff;
  --totality-night: #0e0f11;
  --totality-midnight: #1c1945;
  --totality-day-ink: #111;
  --totality-night-ink: #ededea;
  --totality-accent: #0b6e78;
  --totality-layer: 90;
}
button.eclipse { --eclipse-width: 112px; --eclipse-focus: currentColor; }
article { background: var(--totality-paper); color: var(--totality-ink); }
```

The controller uses one animation frame loop for the lens and the corona. The same position drives the CSS gradients and the diamond glint. During motion the body exposes `--totality` (0 to 1 and back), `--day` and `--nightfall` (percentages) for custom effects. The overlay and temporary properties are removed at rest.

## Development

Open [index.html](index.html) locally to try the demo offline. GitHub Pages serves the same file from `main`.

Run `npm ci`, `npx playwright install chromium` and `npm test`. To use an installed Chrome, run `CHANNEL=chrome npm test` after installing the dependencies. Run `npm run preview:image` to capture the README image from the demo.

Totality builds on [CipherLaw/Eclipse](https://github.com/CipherLaw/eclipse/tree/989c7d8e3944195910f72cbe46a4770569257588) and keeps its button markup and storage convention. Load only one controller per page. The original switch design was inspired by [Matteo’s animation](https://x.com/matteodotsui/status/2131776178218561556).

## License

Copyright © 2026 [CipherLaw](https://www.cipher.law/). Released under the [MIT License](LICENSE).
