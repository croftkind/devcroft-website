# Devcroft website

The Astro product website for [Devcroft](https://github.com/croftkind/devcroft) — the native macOS Agentic Development Environment built with NSH and Rust.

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

## Structure

- `src/pages/index.astro`: Landing page featuring an interactive Devcroft prototype in the hero, followed by real-capture workflow storytelling, architecture pillars, macOS install commands, and FAQ.
- `src/components/InteractivePrototype.astro` + `src/scripts/prototype.ts` + `src/data/prototypeSeed.ts`: Client-side interactive replica of the Devcroft macOS UI backed by a scripted provider and seeded `cluster-platform` / `personal-tools` data (no backend required). Supports switching workspaces/profiles, sending prompts, approving permissions, answering agent questions, inspecting CoW reviews, toggling Task checklists, testing the Token Bucket HTML Artifact simulator, attaching anchors to chat, reviewing PR `#42` drafts, navigating Wiki `[[wiki-links]]` + Git Undo, and using the `⌘/` terminal drawer.
- `src/components/WorkflowStories.astro` + `src/data/showcase.ts`: Five storytelling chapters built to showcase **real UI screenshots, GIFs, or WebM/MP4 clips** captured from Devcroft on macOS.
- `src/components/CommandPalette.astro`: Working `⌘K` quick-navigation command palette wired to prototype surfaces, sections, and Light/Dark theme switching.
- `src/components/InstallTabs.astro`: Homebrew (`croftkind/tap/devcroft`) and release install script tabs for macOS 14+ Apple Silicon.
- `src/styles/global.css`: Semantic light and dark tokens mirrored from `devcroft/desktop/nsh.json`.

### Adding real UI screenshots or GIFs to the workflow stories

Each entry in `workflowChapters` (`src/data/showcase.ts`) has a `media` block that accepts any of:
- `gifSrc`: Animated GIF (e.g. `/media/stories/01-parallel-agents.gif`)
- `videoSrc` (+ optional `posterSrc`): Silent looping WebM/MP4 clip (automatically pauses under `prefers-reduced-motion`)
- `lightSrc` / `darkSrc`: Matching Light & Dark retina WebP/PNG captures (swaps automatically with the site theme and opens in the native enlarge dialog)

Capture clean recordings from Devcroft's seeded sandbox (`mise run dev -- --fresh` in `croftkind/devcroft`), place them in `public/media/stories/`, and set the corresponding fields in `src/data/showcase.ts`.
