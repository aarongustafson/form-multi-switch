# Author the switch examples

Edit the native fragments, descriptions, behavior modules, and stylesheet here,
then run `npm run examples:build`. Commit the generated demos and catalog too.
`npm run examples:check` reports stale output without changing it.

The index keeps the existing main, manual-registration, and guarded-registration
pages and their fragment destinations. Each example selects its displayed source
from the same markup, CSS, or behavior used by the live preview. Keep source
ranges current when editing those files. Translated examples set language and
direction in metadata, outside the displayed markup.

`behavior.js` exports root-scoped mounts for application configuration, form
feedback, diagnostics, and interaction events. Each mount returns cleanup.
The component’s optional `initialize(control, { signal })` scripts remain
separate under `behaviors/`; the component owns their initialization and cleanup.
Displayed JavaScript is never used as runtime code.

The index explicitly compiles those two scripts and three SVG icons to
`examples/assets/`, preserving their bytes. Keep imports, `script` attributes,
CSS URLs, package files, and public exports aligned with those destinations.
Pages stages declared files, not transitive dependencies or the repository.

Eighteen examples are eligible for inline adapters. The icon example remains
excluded until an adapter supports its SVG assets; the two registration pages
remain excluded because registration is a document-level concern. Honor those
exclusions and import behavior modules through their resolved `behaviorPath`,
not the catalog’s source text. The catalog describes examples; the
Custom Elements Manifest remains the API reference.

The registration pages keep local working previews separate from their displayed,
pinned CDN imports. The version hook updates those authored CDN imports and their
version notes, then rebuilds and stages every compiler output. Do not edit
generated pages or assets, remove the release hooks, or publish a catalog without
its declared behavior and icon closure.

For shared layout, tabs, highlighting, and test ownership, read the
[demo guide](../demo/README.md).
