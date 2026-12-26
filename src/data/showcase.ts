export interface StoryMedia {
  /** Optional real animated GIF or WebM/MP4 clip (e.g. "/media/stories/01-parallel-agents.gif" or ".webm"). */
  videoSrc?: string;
  gifSrc?: string;
  /** Optional real retina Light & Dark screenshots (e.g. "/media/stories/01-parallel-agents-light.webp"). */
  lightSrc?: string;
  darkSrc?: string;
  posterSrc?: string;
  width?: number;
  height?: number;
  /** Suggested filename & capture recipe shown only when real media has not been added yet. */
  captureHint: string;
  captureRecipe: string;
}

export interface WorkflowChapter {
  key: "orchestrate" | "artifacts" | "pr-review" | "wiki" | "editor-terminal";
  step: string;
  eyebrow: string;
  headingLead: string;
  headingSerif: string;
  paragraphs: string[];
  highlights: string[];
  linkLabel: string;
  linkHref: string;
  media: StoryMedia;
  alt: string;
}

export interface ArchitecturePillar {
  icon: string;
  label: string;
  title: string;
  description: string;
}

export interface FaqItem {
  question: string;
  answer: string;
  linkText?: string;
  linkHref?: string;
}

export const SITE = {
  repo: "https://github.com/croftkind/devcroft",
  releases: "https://github.com/croftkind/devcroft/releases",
  releaseNotes: "https://github.com/croftkind/devcroft/blob/main/docs/releases.md",
  architectureDoc: "https://github.com/croftkind/devcroft/blob/main/docs/devcroft-v2-architecture.md",
  uxDoc: "https://github.com/croftkind/devcroft/blob/main/docs/devcroft-ux.md",
  canonicalUrl: "https://devcroft.hossainemruz.dev/",
  homebrewCommand: "brew install --cask croftkind/tap/devcroft",
  homebrewUpgrade: "brew upgrade --cask devcroft",
  scriptCommand:
    "curl -fsSL https://github.com/croftkind/devcroft/releases/latest/download/install.sh | bash",
} as const;

export const agents = [
  {
    name: "Claude Code",
    icon: "claude",
    note: "Native streaming, approvals & live quota tracking",
  },
  {
    name: "Codex",
    icon: "codex",
    note: "Model & effort picker with isolated profile homes",
  },
  {
    name: "Antigravity",
    icon: "antigravity",
    note: "ACP bridge with scoped Devcroft MCP tools",
  },
] as const;

export const workflowChapters: WorkflowChapter[] = [
  {
    key: "orchestrate",
    step: "01",
    eyebrow: "PARALLEL MULTI-AGENT SESSIONS",
    headingLead: "One task. Multiple repos.",
    headingSerif: "Zero branch collisions.",
    paragraphs: [
      "Start a session from your sidebar or a linked Task. Your Main thread explores read-only mirrors immediately and checks out repositories on demand—delegating parallel Child threads across sibling repos on whichever provider fits best.",
      "Every write acquires a per-checkout lock and captures before/after Git checkpoints. Spin up a fresh-context Review thread in a disposable copy-on-write snapshot while implementation keeps moving.",
    ],
    highlights: [
      "Mix Claude Code, Codex & Antigravity inside one session",
      "Per-repo write locks with turn-level Git checkpoints",
      "Disposable CoW review snapshots never block active edits",
    ],
    linkLabel: "Read the architecture overview",
    linkHref: SITE.architectureDoc,
    media: {
      captureHint: "public/media/stories/01-parallel-agents.gif (or .webp)",
      captureRecipe:
        "Capture Main + delegated Child + CoW Review split view in cluster-platform (Task #1) via mise run dev -- --fresh.",
    },
    alt: "Real Devcroft capture showing Main, delegated Child, and CoW Review threads working together in cluster-platform.",
  },
  {
    key: "artifacts",
    step: "02",
    eyebrow: "INTERACTIVE ARTIFACTS",
    headingLead: "Plans and prototypes you can",
    headingSerif: "actually point at.",
    paragraphs: [
      "Rollout plans, RFCs, Mermaid diagrams, and sandboxed WKWebView HTML prototypes live as versioned workspace Artifacts—discoverable from the producing session, linked tasks, and the Artifacts gallery.",
      "Highlight a sentence in Markdown or select a visual element in an interactive HTML preview to attach a structured anchor straight into chat. Feedback always links back to the exact revision.",
    ],
    highlights: [
      "Versioned Markdown + sandboxed native WKWebView HTML",
      "Targeted text and HTML element anchors straight into chat",
      "Revision switcher with Preview, Source, and On-this-page outline",
    ],
    linkLabel: "Explore the UX specification",
    linkHref: `${SITE.uxDoc}#artifacts`,
    media: {
      captureHint: "public/media/stories/02-artifact-anchor.gif (or .webp)",
      captureRecipe:
        "Record selecting a sentence in Rate Limiter Rollout Plan (or clicking Token Bucket Visual Explainer) and attaching the anchor to chat.",
    },
    alt: "Real Devcroft capture showing a versioned Artifact with an anchored selection attached to the session composer.",
  },
  {
    key: "pr-review",
    step: "03",
    eyebrow: "GITHUB PULL REQUEST REVIEW",
    headingLead: "Review PRs without",
    headingSerif: "leaving your keys.",
    paragraphs: [
      "Workspace watch rules discover open pull requests across every attached repo and surface updates in your Global Inbox. Open any PR for a focused three-pane review: changed files and progress on the left, diffs and CI checks in the center, and a PR Review assistant on the right.",
      "Ask the PR agent to inspect the diff and draft inline comments—every suggestion stays an editable local draft until you explicitly submit your review to GitHub.",
    ],
    highlights: [
      "Auto-watch rules by author, review request, repo, or label",
      "Attach diff line selections directly into PR review chat",
      "Agent comments remain local drafts until you confirm posting",
    ],
    linkLabel: "See how PR reviews work",
    linkHref: `${SITE.uxDoc}#pull-request-review`,
    media: {
      captureHint: "public/media/stories/03-pr-review.gif (or .webp)",
      captureRecipe:
        "Capture PR #42 three-pane review showing diff, CI checks, and an editable agent-drafted inline comment.",
    },
    alt: "Real Devcroft capture showing PR #42 diff, CI checks, and an editable local agent-drafted review comment.",
  },
  {
    key: "wiki",
    step: "04",
    eyebrow: "GIT-BACKED PERSONAL WIKI",
    headingLead: "Shared memory in plain",
    headingSerif: "Markdown and Git.",
    paragraphs: [
      "Architectural notes and runbooks live as plain Markdown files inside a local Git repository with a derived SQLite FTS5 search index, [[wiki-link]] autocomplete, and live backlinks.",
      "Both you and your agents read and update entries directly. Every edit records clean human, external-editor, or agent attribution—so Zed and Obsidian work alongside Devcroft and any change is one click to undo.",
    ],
    highlights: [
      "Plain Markdown + local Git history + instant FTS5 search",
      "Rich editor with [[wiki-link]] autocomplete and Raw view toggle",
      "Attributed commits with conflict checks and one-click undo",
    ],
    linkLabel: "How the Git-backed Wiki works",
    linkHref: `${SITE.architectureDoc}#23-git-backed-plain-markdown-wiki--derived-fts5-index`,
    media: {
      captureHint: "public/media/stories/04-wiki.gif (or .webp)",
      captureRecipe:
        "Capture Rate Limiting Wiki entry showing [[wiki-links]], backlinks panel, and the Git revision history drawer.",
    },
    alt: "Real Devcroft capture showing the Git-backed Wiki with backlinks and attributed revision history.",
  },
  {
    key: "editor-terminal",
    step: "05",
    eyebrow: "EDITOR, DIFFS & GHOSTTY TERMINAL",
    headingLead: "Native speed from quick",
    headingSerif: "edits to shell.",
    paragraphs: [
      "Inspect base, uncommitted, or per-turn checkpoint diffs, make quick edits in the lock-aware built-in editor, or hand off to Zed, VS Code, or Neovim whenever you want a full IDE.",
      "Press Cmd+/ to slide up a GPU-accelerated libghostty-vt terminal drawer backed by host-owned PTYs. Switch tabs or even quit the desktop window—your running shells and agent turns keep going.",
    ],
    highlights: [
      "Lock-aware built-in Editor with automatic reload when locks clear",
      "Host-owned libghostty-vt GPU terminal drawer (Cmd+/)",
      "Default and Neovim keyboard navigation with Cmd+K & Cmd+J",
    ],
    linkLabel: "Inspect the desktop architecture",
    linkHref: SITE.architectureDoc,
    media: {
      captureHint: "public/media/stories/05-editor-terminal.gif (or .webp)",
      captureRecipe:
        "Record toggling the Cmd+/ libghostty-vt terminal drawer alongside the built-in Editor and checkpoint diff.",
    },
    alt: "Real Devcroft capture showing the built-in Editor, grouped checkpoint diff, and Cmd+/ Ghostty terminal drawer.",
  },
];

export const architecturePillars: ArchitecturePillar[] = [
  {
    icon: "spark",
    label: "NSH + APPKIT",
    title: "Truly native macOS UI.",
    description:
      "Built on NSH with native AppKit views, CoreText typography, continuous macOS corners, and tuned light and dark themes—zero Electron overhead.",
  },
  {
    icon: "terminal",
    label: "LOCAL RUST HOST",
    title: "Close the window. Lose nothing.",
    description:
      "A single local devcroft-host daemon owns agent runs, PTYs, and SQLite state over a private Unix socket. Quitting the UI leaves active work running.",
  },
  {
    icon: "lock",
    label: "ISOLATED CHECKOUTS",
    title: "No ghost edits or branch fights.",
    description:
      "Per-repo write locks, before/after Git checkpoints, and disposable CoW review snapshots keep concurrent threads predictable and safe to cancel.",
  },
  {
    icon: "book",
    label: "PROFILES & LOCAL DATA",
    title: "Work and Personal, cleanly apart.",
    description:
      "Everything lives under ~/devcroft: isolated Work/Personal credential homes, one SQLite database, and plain Markdown Wiki entries in Git.",
  },
];

export const faqs: FaqItem[] = [
  {
    question: "Does Devcroft include AI models or require a separate subscription?",
    answer:
      "No. Devcroft brings your existing Claude Code, Codex, and Antigravity accounts into one native macOS interface. Sign in directly inside Profiles & Providers—your accounts, models, and rate limits stay isolated per profile.",
  },
  {
    question: "Can I separate Work and Personal accounts cleanly?",
    answer:
      "Yes. Profiles isolate provider homes, GitHub identities, instructions (AGENTS.md), skills, and MCP servers. You can switch between Work and Personal workspaces—or open standalone General Chats—without credentials ever mixing.",
  },
  {
    question: "Can I keep using Neovim, Zed, or VS Code alongside Devcroft?",
    answer:
      "Yes. Devcroft includes a fast lock-aware built-in editor and Neovim keybindings, plus one-click handoff to your preferred external editor. External edits automatically appear in your session diffs.",
  },
  {
    question: "What platforms are supported in v1.0.0?",
    answer:
      "Devcroft v1.0.0 targets macOS 14 (Sonoma) or later on Apple Silicon. The NSH desktop app and its bundled local Rust host ship together—no separate CLI is installed on your PATH. Linux and Windows are not supported yet.",
  },
  {
    question: "Is Devcroft open source?",
    answer:
      "Yes. Devcroft is MIT-licensed. You can inspect the Rust host, protocol, and NSH desktop client, run an isolated local dev sandbox, or contribute on GitHub.",
    linkText: "croftkind/devcroft",
    linkHref: SITE.repo,
  },
];
