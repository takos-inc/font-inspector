# Font Inspector (Takosumi / Takoform Edge)

OpenType, TrueType, and WOFF font & glyph inspector powered by `opentype.js`. Drag and drop any `.ttf`, `.otf`, or `.woff` font to inspect metrics, Bezier glyph outlines, control points, OpenType tables, kerning pairs, and live typography waterfalls directly in the browser.

This repository packages a zero-CDN static web application powered by upstream [opentypejs/opentype.js](https://github.com/opentypejs/opentype.js) for one-click deployment on **Takosumi** and **Takoform Edge** using a **static-only `WorkerVersion`** (`handlers = []`, zero Worker code bundles, zero runtime CDN calls).

## Upstream Attribution & License

- **Upstream project**: [opentypejs/opentype.js](https://github.com/opentypejs/opentype.js) — Copyright (c) 2020 Frederik De Bleser (`MIT`)
- **Bundled sample font**: `Roboto-Regular.ttf` from [googlefonts/roboto-2](https://github.com/googlefonts/roboto-2) — Copyright Google Inc. (`Apache-2.0`)
- **License**: `MIT` (see the `LICENSE` file in this repository)

## Features

- Drag-and-drop or file-picker support for `.ttf`, `.otf`, and `.woff` fonts (plus preloaded Roboto sample font)
- Searchable glyph grid with Unicode codepoints, glyph names, and pagination
- Interactive Glyph Anatomy Canvas showing Bezier outlines, on-curve/off-curve control handles, ascender/descender/x-height/baseline guides, advance width, and SVG path export
- Live typography waterfall preview (12px–64px) with editable text, kerning toggle, and tracking slider
- Complete OpenType metadata, typography metrics, SFNT table inspector, and kerning pair analyzer

## Deployment Architecture

The OpenTofu module under [`deploy/takoform-edge-v1/`](deploy/takoform-edge-v1/) provisions a pure static-asset Edge Worker using `registry.opentofu.org/takos-inc/edge` (`v1.0.1`):

- `edge_module_worker.app`
- `edge_static_asset_bundle.assets` (immutable `StaticAssetBundle/1.0.0` pinned by Git commit SHA and SHA-256 digest)
- `edge_worker_version.app` (`handlers = []`, `run_worker_first = false`, `not_found_handling = "single_page_application"`, zero Worker scripts)
- `edge_worker_deployment.app` (`weight = 10000`)
- `edge_worker_endpoint.app`

## Validation

```sh
cd deploy/takoform-edge-v1
tofu init -backend=false
tofu validate
```
