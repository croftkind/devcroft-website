# Devcroft website

The Astro product website for [Devcroft](https://github.com/croftkind/devcroft), at **https://devcroft.hossainemruz.dev**.

## Local development

Use Node.js 22.12+ (an even-numbered supported release).

```sh
npm ci
npm run dev
```

```sh
npm run check
npm run build
npm run preview
```

## Cloudflare

This is a static Astro build; no server adapter or secrets are required.

**Cloudflare Pages:** connect this repository, select Astro, use `npm run build` as the build command and `dist` as the output directory. Set the build environment to Node.js 22.12+ or 24. Add `devcroft.hossainemruz.dev` under Custom domains and follow Cloudflare's DNS instructions.

**Cloudflare Workers:** `wrangler.jsonc` configures static assets from `dist` and proper 404 handling. After building, run `npx wrangler deploy` when ready to publish, then attach the same custom domain in Cloudflare. Deployment has deliberately not been performed by this implementation.

The canonical domain is configured in `astro.config.mjs`, page metadata, and `public/robots.txt`.

## Homepage

The Mac homepage previews the NSH and Rust redesign. Its interactive walkthrough uses a local sample session with simulated agents, diffs, test results and a pull request. It makes no requests to agent services or GitHub.

- `src/pages/index.astro` contains the headline, appearance switch, provider list, Mac features, release information, and page metadata.
- `src/components/Demo.astro`, `src/scripts/demo.ts`, and `src/styles/demo.css` implement the demo. The demo waits for an explicit action at each decision. The transition table controls intermediate delays and the skip action. Keep all demo markup limited to trusted, static sample data.
- `src/components/Workflow.astro` uses the ordered steps and crop offsets in `src/data/showcase.ts`. `src/components/ScreenshotViewer.astro` enhances full-image links with a zoomable dialog.
- `src/components/Landscape.astro` and `src/styles/global.css` define the landscape, day and dusk colors, gallery, and responsive layout. The app stays in its original dark appearance.
- `public/images/social.svg` is the source for the 1200 × 630 sharing card. Render it to `public/images/social.png` when changing the artwork.

### Release updates

The install section distinguishes the preview from the published v0.5.0 build. When a release is ready, verify the archive, installer, Homebrew cask, supported systems, and release notes against the desktop release instructions. Update the download section in `src/pages/index.astro` and both methods in `src/components/InstallTabs.astro` together. The older CLI instructions only apply to v0.5.0.

### Screenshots

The seven WebP files in `public/media` used by the homepage come from the Devcroft sample workspace in the desktop repository’s `docs/images`. The session image is 2992 × 1882. Task, delegation, plan, review, inbox, and usage are 2980 × 1882. The demo falls back to the session capture without JavaScript.

Before launch, recapture the sample session without development or scripted-provider labels. Keep the original framing and remove private data. Check the desktop and mobile crop offsets, the two popover crops in global CSS, and the full-window dialogs. Agent marks identify their respective products. The Antigravity mark and demo icons come from the desktop app’s icon assets.

### Browser checks

Run the build and preview commands above. At phone and desktop widths, run both agents, open each thread, request review, apply the fix, and open PR #42. Restart during a run and check that a pending timer cannot change the reset session. Check both drawers, session search, terminal, appearance toggle, workflow arrow keys, dialog zoom and Escape, and both install commands. Verify the screenshot and install fallbacks with JavaScript disabled.
