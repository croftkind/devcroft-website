export type ProtoSurface =
  | "sessions"
  | "tasks"
  | "artifacts"
  | "prs"
  | "editor"
  | "wiki"
  | "general";

export type ThreadKind = "main" | "child" | "review";

export interface ProtoToolCall {
  tool: string;
  detail: string;
  status: "done" | "running";
}

export interface ProtoApproval {
  id: string;
  kind: "permission" | "question";
  title: string;
  detail: string;
  options?: string[];
  status: "pending" | "approved" | "denied" | "answered";
  answer?: string;
}

export interface ProtoMessage {
  id: string;
  role: "user" | "agent" | "system";
  text: string;
  anchor?: string;
  tools?: ProtoToolCall[];
  card?: { tone: "ok" | "info" | "warn"; badge: string; text: string; actionLabel?: string; actionTarget?: string };
  approval?: ProtoApproval;
}

export interface ProtoThread {
  id: string;
  kind: ThreadKind;
  label: string;
  providerId: string;
  model: string;
  effort: "low" | "medium" | "high";
  repo?: string;
  status: "idle" | "running" | "waiting" | "done";
  messages: ProtoMessage[];
}

export interface ProtoCheckout {
  repo: string;
  branch: string;
  base: string;
  added: number;
  deleted: number;
  lockedBy?: string;
}

export interface ProtoSession {
  id: string;
  workspaceId: string;
  title: string;
  taskNumber?: number;
  updated: string;
  unread?: boolean;
  threads: ProtoThread[];
  checkouts: ProtoCheckout[];
}

export interface ProtoTask {
  id: string;
  workspaceId: string;
  number: number;
  title: string;
  status: "todo" | "in_progress" | "done";
  description: string;
  checklist: Array<{ text: string; done: boolean }>;
  linkedSessionId?: string;
  linkedPrNumber?: number;
  linkedArtifacts?: string[];
}

export interface ProtoArtifact {
  id: string;
  workspaceId: string;
  title: string;
  format: "markdown" | "html";
  latestRev: number;
  revisions: Array<{
    rev: number;
    summary: string;
    paragraphs: string[];
  }>;
}

export interface ProtoPr {
  id: string;
  workspaceId: string;
  number: number;
  repo: string;
  title: string;
  author: string;
  branch: string;
  checks: string;
  watched: boolean;
  unread: boolean;
  files: Array<{
    path: string;
    added: number;
    deleted: number;
    lines: Array<{ type: "ctx" | "add" | "del"; num: string; code: string }>;
  }>;
  draft: {
    file: string;
    line: number;
    body: string;
    status: "draft" | "submitted" | "discarded";
  };
}

export interface ProtoWikiEntry {
  slug: string;
  title: string;
  tags: string[];
  body: string;
  backlinks: string[];
  history: Array<{ id: string; author: "Agent" | "You" | "External"; summary: string; when: string }>;
}

export interface ProtoProvider {
  id: string;
  name: string;
  icon: string;
  model: string;
  effort: "low" | "medium" | "high";
  fiveHourPct: number;
  sevenDayPct: number;
  contextLabel: string;
}

export interface ProtoWorkspace {
  id: string;
  name: string;
  profile: "Work" | "Personal";
  accent: string;
  repos: string[];
}

export interface ProtoState {
  workspaceId: string;
  surface: ProtoSurface;
  activeSessionId: string;
  activeThreadId: string;
  activeTaskId: string;
  activeArtifactId: string;
  activeArtifactRev: number;
  activePrId: string;
  activeEditorFile: string;
  editorMode: "editor" | "diff";
  diffScope: "checkpoint" | "base" | "uncommitted";
  activeWikiSlug: string;
  wikiView: "rich" | "raw";
  activeGeneralId: string;
  inspectorOpen: boolean;
  terminalOpen: boolean;
  activePopover: "none" | "agents" | "inbox" | "providers" | "workspaces";
  attachedAnchor: string | null;
  selectedProviderId: string;
  selectedEffort: "low" | "medium" | "high";
  streaming: boolean;
  bucketTokens: number;
  bucketLog: string[];
  terminalLines: string[];
  workspaces: ProtoWorkspace[];
  providers: ProtoProvider[];
  sessions: ProtoSession[];
  tasks: ProtoTask[];
  artifacts: ProtoArtifact[];
  prs: ProtoPr[];
  wiki: ProtoWikiEntry[];
  generalChats: Array<{
    id: string;
    profile: "Work" | "Personal";
    title: string;
    messages: ProtoMessage[];
  }>;
}

export const EDITOR_FILES: Record<
  string,
  {
    repo: string;
    lockedBy?: string;
    code: string[];
    diff: Array<{ type: "ctx" | "add" | "del"; num: string; code: string }>;
  }
> = {
  "api/src/limiter.rs": {
    repo: "api",
    code: [
      "pub struct TokenBucket {",
      "    capacity: f64,",
      "    refill_per_sec: f64,",
      "    tokens: f64,",
      "    last_refill: Instant,",
      "}",
      "",
      "impl TokenBucket {",
      "    pub fn allow(&mut self, now: Instant) -> LimitDecision {",
      "        let elapsed = now.saturating_duration_since(self.last_refill).as_secs_f64();",
      "        self.tokens = (self.tokens + elapsed * self.refill_per_sec).min(self.capacity);",
      "        self.last_refill = now;",
      "        if self.tokens >= 1.0 {",
      "            self.tokens -= 1.0;",
      "            LimitDecision::Allowed",
      "        } else {",
      "            LimitDecision::Throttled { retry_after_secs: 2 }",
      "        }",
      "    }",
      "}",
    ],
    diff: [
      { type: "ctx", num: " 9", code: "    pub fn allow(&mut self, now: Instant) -> LimitDecision {" },
      { type: "del", num: "10", code: "        let elapsed = now.duration_since(self.last_refill).as_secs_f64();" },
      { type: "add", num: "10", code: "        let elapsed = now.saturating_duration_since(self.last_refill).as_secs_f64();" },
      { type: "add", num: "11", code: "        self.tokens = (self.tokens + elapsed * self.refill_per_sec).min(self.capacity);" },
      { type: "ctx", num: "12", code: "        self.last_refill = now;" },
    ],
  },
  "api/src/routes.rs": {
    repo: "api",
    code: [
      "pub fn should_limit(path: &str) -> bool {",
      "    !matches!(path, \"/healthz\" | \"/readyz\")",
      "}",
      "",
      "pub async fn dispatch(req: Request, limiter: &Limiter) -> Response {",
      "    if should_limit(req.path()) {",
      "        if let LimitDecision::Throttled { retry_after_secs } = limiter.check(&req) {",
      "            return Response::too_many_requests(retry_after_secs);",
      "        }",
      "    }",
      "    route_upstream(req).await",
      "}",
    ],
    diff: [
      { type: "ctx", num: " 1", code: "pub fn should_limit(path: &str) -> bool {" },
      { type: "del", num: " 2", code: "    path != \"/healthz\"" },
      { type: "add", num: " 2", code: "    !matches!(path, \"/healthz\" | \"/readyz\")" },
      { type: "ctx", num: " 3", code: "}" },
    ],
  },
  "web/src/api.ts": {
    repo: "web",
    code: [
      "export async function fetchWithBackoff(url: string, attempt = 0): Promise<Response> {",
      "  const res = await fetch(url);",
      "  if (res.status === 429 && attempt < 3) {",
      "    const retryAfter = Number(res.headers.get(\"Retry-After\") ?? \"1\");",
      "    const jitterMs = Math.floor(Math.random() * 150);",
      "    await delay(retryAfter * 1000 + jitterMs);",
      "    return fetchWithBackoff(url, attempt + 1);",
      "  }",
      "  return res;",
      "}",
    ],
    diff: [
      { type: "add", num: " 3", code: "  if (res.status === 429 && attempt < 3) {" },
      { type: "add", num: " 4", code: "    const retryAfter = Number(res.headers.get(\"Retry-After\") ?? \"1\");" },
      { type: "add", num: " 5", code: "    const jitterMs = Math.floor(Math.random() * 150);" },
      { type: "add", num: " 6", code: "    await delay(retryAfter * 1000 + jitterMs);" },
    ],
  },
};

export function createInitialProtoState(): ProtoState {
  return {
    workspaceId: "cluster-platform",
    surface: "sessions",
    activeSessionId: "ses-rate-limit",
    activeThreadId: "thr-main",
    activeTaskId: "tsk-1",
    activeArtifactId: "art-plan",
    activeArtifactRev: 2,
    activePrId: "pr-42",
    activeEditorFile: "api/src/limiter.rs",
    editorMode: "diff",
    diffScope: "checkpoint",
    activeWikiSlug: "rate-limiting",
    wikiView: "rich",
    activeGeneralId: "gen-work",
    inspectorOpen: true,
    terminalOpen: false,
    activePopover: "none",
    attachedAnchor: null,
    selectedProviderId: "claude",
    selectedEffort: "high",
    streaming: false,
    bucketTokens: 5,
    bucketLog: ["Bucket ready · 5 / 5 tokens · /healthz exempt"],
    terminalLines: [
      "devcroft-host PTY attached · cluster-platform/api (devcroft/rate-limit)",
      "$ cargo test -p api limiter",
      "running 4 tests",
      "test limiter::burst_exhaustion ... ok",
      "test limiter::refill_monotonic ... ok",
      "test routes::healthz_exempt ... ok",
      "test result: ok. 4 passed; 0 failed in 0.11s",
    ],
    workspaces: [
      {
        id: "cluster-platform",
        name: "cluster-platform",
        profile: "Work",
        accent: "#1c5ed6",
        repos: ["api", "web", "infra"],
      },
      {
        id: "personal-tools",
        name: "personal-tools",
        profile: "Personal",
        accent: "#178055",
        repos: ["notes"],
      },
    ],
    providers: [
      {
        id: "claude",
        name: "Claude Code",
        icon: "/images/claude.svg",
        model: "claude-sonnet",
        effort: "high",
        fiveHourPct: 38,
        sevenDayPct: 52,
        contextLabel: "62k / 200k",
      },
      {
        id: "codex",
        name: "Codex",
        icon: "/images/codex.svg",
        model: "gpt-codex",
        effort: "medium",
        fiveHourPct: 16,
        sevenDayPct: 24,
        contextLabel: "27k / 128k",
      },
      {
        id: "antigravity",
        name: "Antigravity",
        icon: "/images/antigravity.svg",
        model: "gemini-neon",
        effort: "high",
        fiveHourPct: 29,
        sevenDayPct: 41,
        contextLabel: "184k / 1M",
      },
    ],
    sessions: [
      {
        id: "ses-rate-limit",
        workspaceId: "cluster-platform",
        title: "Add per-account rate limiting",
        taskNumber: 1,
        updated: "Just now",
        checkouts: [
          { repo: "api", branch: "devcroft/rate-limit", base: "main", added: 84, deleted: 9 },
          { repo: "web", branch: "devcroft/rate-limit", base: "main", added: 42, deleted: 4 },
          { repo: "infra", branch: "devcroft/rate-limit", base: "main", added: 11, deleted: 0 },
        ],
        threads: [
          {
            id: "thr-main",
            kind: "main",
            label: "Main",
            providerId: "claude",
            model: "claude-sonnet",
            effort: "high",
            repo: "api",
            status: "idle",
            messages: [
              {
                id: "m1",
                role: "user",
                text: "Implement the per-account TokenBucket limiter in api/src/limiter.rs with Retry-After headers, delegate web backoff to a child thread, and run a CoW review.",
              },
              {
                id: "m2",
                role: "agent",
                tools: [
                  { tool: "checkout_repo", detail: "api, web, infra · before checkpoint saved", status: "done" },
                  { tool: "delegate_child", detail: "Update web client backoff (web) · Codex", status: "done" },
                  { tool: "start_review", detail: "Disposable CoW snapshot over api + web", status: "done" },
                ],
                text: "Implemented TokenBucket in api/src/limiter.rs with monotonic refill and /healthz exemption in api/src/routes.rs. The delegated Codex child thread finished Retry-After backoff in web/src/api.ts, and the fresh-context Review thread flagged one clock-skew edge case.",
                card: {
                  tone: "info",
                  badge: "Review finding",
                  text: "Review flagged saturating_duration_since in TokenBucket::allow",
                  actionLabel: "Inspect Review",
                  actionTarget: "thread:thr-review",
                },
              },
            ],
          },
          {
            id: "thr-child",
            kind: "child",
            label: "Child · web",
            providerId: "codex",
            model: "gpt-codex",
            effort: "low",
            repo: "web",
            status: "done",
            messages: [
              {
                id: "mc1",
                role: "user",
                text: "Respect 429 Too Many Requests and Retry-After headers in web/src/api.ts.",
              },
              {
                id: "mc2",
                role: "agent",
                tools: [{ tool: "acquire_repo_write_lock", detail: "web · isolated checkout", status: "done" }],
                text: "Updated web/src/api.ts to parse Retry-After headers on 429 responses and apply jittered backoff up to 3 attempts for idempotent GET requests. All 4 client retry tests pass.",
                card: {
                  tone: "ok",
                  badge: "Completed",
                  text: "web/src/api.ts · +42 −4 · checkpoint recorded",
                  actionLabel: "Open Diff",
                  actionTarget: "editor:web/src/api.ts",
                },
              },
            ],
          },
          {
            id: "thr-review",
            kind: "review",
            label: "Review · CoW",
            providerId: "antigravity",
            model: "gemini-neon",
            effort: "high",
            status: "done",
            messages: [
              {
                id: "mr1",
                role: "system",
                text: "Fresh-context review running in a disposable CoW snapshot pinned to api + web checkpoints. Implementation can continue in Main without blocking.",
              },
              {
                id: "mr2",
                role: "agent",
                text: "Reviewed api/src/limiter.rs, api/src/routes.rs, and web/src/api.ts. One actionable finding: use saturating_duration_since on Instant to avoid clock-skew edge cases, and confirm /readyz is also exempt from token consumption.",
                card: {
                  tone: "warn",
                  badge: "1 finding",
                  text: "api/src/limiter.rs:10 — Guard clock skew & exempt /readyz",
                  actionLabel: "Address in Main",
                  actionTarget: "address:Guard clock skew with saturating_duration_since and ensure /readyz bypasses TokenBucket",
                },
              },
            ],
          },
        ],
      },
      {
        id: "ses-approval",
        workspaceId: "cluster-platform",
        title: "Approve a proposed edit",
        updated: "4m ago",
        unread: true,
        checkouts: [
          { repo: "infra", branch: "devcroft/rate-env", base: "main", added: 6, deleted: 1, lockedBy: "Main" },
        ],
        threads: [
          {
            id: "thr-approve",
            kind: "main",
            label: "Main",
            providerId: "antigravity",
            model: "gemini-neon",
            effort: "medium",
            repo: "infra",
            status: "waiting",
            messages: [
              {
                id: "ma1",
                role: "user",
                text: "Add default burst and refill env vars to infra/deploy/rate-limit.env and run the validation script.",
              },
              {
                id: "ma2",
                role: "agent",
                text: "I prepared the environment defaults for staging and production. Approve running the deployment validation command to continue:",
                approval: {
                  id: "req-approve-1",
                  kind: "permission",
                  title: "Run command in infra",
                  detail: "./scripts/validate-env.sh deploy/rate-limit.env",
                  status: "pending",
                },
              },
            ],
          },
        ],
      },
      {
        id: "ses-question",
        workspaceId: "cluster-platform",
        title: "Answer an agent question",
        updated: "9m ago",
        unread: true,
        checkouts: [],
        threads: [
          {
            id: "thr-question",
            kind: "main",
            label: "Main",
            providerId: "claude",
            model: "claude-sonnet",
            effort: "medium",
            status: "waiting",
            messages: [
              {
                id: "mq1",
                role: "user",
                text: "Design the rate-limit key strategy for unauthenticated edge requests.",
              },
              {
                id: "mq2",
                role: "agent",
                text: "Before editing api/src/routes.rs, how should unauthenticated requests be bucketed?",
                approval: {
                  id: "req-question-1",
                  kind: "question",
                  title: "Choose fallback bucket key",
                  detail: "Applies when X-Account-Id is missing from incoming requests.",
                  options: [
                    "Bucket by client IP (/24 prefix)",
                    "Use a shared anonymous burst pool",
                    "Reject unauthenticated routes with 401",
                  ],
                  status: "pending",
                },
              },
            ],
          },
        ],
      },
      {
        id: "ses-arch",
        workspaceId: "cluster-platform",
        title: "Architecture exploration",
        updated: "22m ago",
        checkouts: [],
        threads: [
          {
            id: "thr-arch",
            kind: "main",
            label: "Main",
            providerId: "antigravity",
            model: "gemini-neon",
            effort: "high",
            status: "idle",
            messages: [
              {
                id: "mx1",
                role: "user",
                text: "How should we structure per-account rate limiting across api, web, and infra?",
              },
              {
                id: "mx2",
                role: "agent",
                text: "Keep token-bucket state in api/src/limiter.rs keyed by account_id, handle 429 + Retry-After backoff in web/src/api.ts, and keep burst defaults in infra/deploy/rate-limit.env. I published rev 2 of Rate Limiter Rollout Plan and the Token Bucket Visual Explainer.",
                card: {
                  tone: "info",
                  badge: "Artifact · v2",
                  text: "Rate Limiter Rollout Plan linked to Task #1",
                  actionLabel: "Open Artifact",
                  actionTarget: "artifact:art-plan",
                },
              },
            ],
          },
        ],
      },
      {
        id: "ses-notes",
        workspaceId: "personal-tools",
        title: "Organize dotfiles & weekly notes",
        updated: "1h ago",
        checkouts: [{ repo: "notes", branch: "devcroft/notes-index", base: "main", added: 18, deleted: 2 }],
        threads: [
          {
            id: "thr-notes",
            kind: "main",
            label: "Main",
            providerId: "codex",
            model: "gpt-codex",
            effort: "medium",
            repo: "notes",
            status: "idle",
            messages: [
              { id: "mn1", role: "user", text: "Clean up my personal notes index using my Personal profile." },
              {
                id: "mn2",
                role: "agent",
                text: "Running inside your isolated Personal profile. Cleaned up 14 markdown links in notes/README.md without touching your Work credentials or GitHub account.",
              },
            ],
          },
        ],
      },
    ],
    tasks: [
      {
        id: "tsk-1",
        workspaceId: "cluster-platform",
        number: 1,
        title: "Add per-account rate limiting",
        status: "in_progress",
        description:
          "Implement per-account token bucket rate limiting in api, add Retry-After backoff in web, and keep /healthz & /readyz exempt.",
        checklist: [
          { text: "Implement TokenBucket in api/src/limiter.rs", done: true },
          { text: "Delegate Retry-After backoff in web/src/api.ts", done: true },
          { text: "Verify /healthz and /readyz exemptions in PR #42", done: true },
          { text: "Record final thresholds in Wiki [[Rate Limiting]]", done: false },
        ],
        linkedSessionId: "ses-rate-limit",
        linkedPrNumber: 42,
        linkedArtifacts: ["art-plan", "art-html"],
      },
      {
        id: "tsk-2",
        workspaceId: "cluster-platform",
        number: 2,
        title: "Migrate health checks to structured JSON",
        status: "todo",
        description:
          "Return machine-readable status, uptime, and build SHA from /healthz without allocating on the hot path.",
        checklist: [
          { text: "Define HealthPayload struct in api/src/routes.rs", done: false },
          { text: "Update readiness probes in infra/", done: false },
        ],
      },
      {
        id: "tsk-3",
        workspaceId: "personal-tools",
        number: 1,
        title: "Automate weekly dotfiles snapshot",
        status: "in_progress",
        description: "Keep macOS preferences and zsh config cleanly synced in personal-tools/notes.",
        checklist: [
          { text: "Audit Brewfile packages", done: true },
          { text: "Add mise tool versions", done: false },
        ],
        linkedSessionId: "ses-notes",
      },
    ],
    artifacts: [
      {
        id: "art-plan",
        workspaceId: "cluster-platform",
        title: "Rate Limiter Rollout Plan",
        format: "markdown",
        latestRev: 2,
        revisions: [
          {
            rev: 1,
            summary: "Initial rollout phases and token bucket parameters",
            paragraphs: [
              "Protect api endpoints against noisy neighbors using a per-account token bucket keyed by X-Account-Id.",
              "Roll out in shadow mode for 24 hours, then enforce 60 req/min sustained with a burst of 15.",
              "Update web/src/api.ts to respect Retry-After headers on 429 responses.",
            ],
          },
          {
            rev: 2,
            summary: "Added /healthz & /readyz exemption and observability checklist",
            paragraphs: [
              "Protect api endpoints against noisy neighbors without throttling healthy accounts.",
              "Exempt /healthz and /readyz probes from token consumption before enabling 429 enforcement.",
              "Enforce per-account buckets (60 req/min sustained, burst 15) and cap client retries with jittered backoff in web/src/api.ts.",
            ],
          },
        ],
      },
      {
        id: "art-html",
        workspaceId: "cluster-platform",
        title: "Token Bucket Visual Explainer",
        format: "html",
        latestRev: 1,
        revisions: [
          {
            rev: 1,
            summary: "Interactive sandboxed WKWebView token-bucket simulation",
            paragraphs: [
              "Interactive HTML prototype rendered inside Devcroft’s sandboxed WKWebView. Try firing requests or a burst below.",
            ],
          },
        ],
      },
    ],
    prs: [
      {
        id: "pr-42",
        workspaceId: "cluster-platform",
        number: 42,
        repo: "api",
        title: "Keep health checks out of the rate limiter",
        author: "ada",
        branch: "devcroft/rate-limit → main",
        checks: "3 / 3 checks passed",
        watched: true,
        unread: true,
        files: [
          {
            path: "api/src/routes.rs",
            added: 4,
            deleted: 1,
            lines: [
              { type: "ctx", num: " 1", code: "pub fn should_limit(path: &str) -> bool {" },
              { type: "del", num: " 2", code: "    path != \"/healthz\"" },
              { type: "add", num: " 2", code: "    !matches!(path, \"/healthz\" | \"/readyz\" | \"/metrics\")" },
              { type: "ctx", num: " 3", code: "}" },
            ],
          },
        ],
        draft: {
          file: "api/src/routes.rs",
          line: 2,
          body: "Should /metrics require an internal listener check so external callers cannot bypass rate limits by hitting /metrics?",
          status: "draft",
        },
      },
    ],
    wiki: [
      {
        slug: "rate-limiting",
        title: "Rate Limiting",
        tags: ["architecture", "api"],
        body: "Per-account token buckets run in api/src/limiter.rs before upstream dispatch. See [[Architecture Overview]] for edge topology and [[Local Dev Workflow]] for testing bursts locally.\n\nHealth probes (/healthz, /readyz) bypass token consumption so orchestration stays healthy during traffic spikes.",
        backlinks: ["architecture-overview", "local-dev-workflow"],
        history: [
          { id: "c1", author: "Agent", summary: "Document /readyz exemption from Task #1", when: "3m ago" },
          { id: "c2", author: "You", summary: "Initial token bucket parameters", when: "Yesterday" },
        ],
      },
      {
        slug: "architecture-overview",
        title: "Architecture Overview",
        tags: ["architecture", "platform"],
        body: "cluster-platform pairs a Rust api gateway, a TypeScript web console, and infra deployment manifests.\n\nTraffic enters through the gateway where [[Rate Limiting]] guards upstream services. Local verification follows [[Local Dev Workflow]].",
        backlinks: ["rate-limiting"],
        history: [{ id: "c3", author: "You", summary: "Map api, web, and infra responsibilities", when: "2d ago" }],
      },
      {
        slug: "local-dev-workflow",
        title: "Local Dev Workflow",
        tags: ["dev", "testing"],
        body: "Run isolated checks inside Devcroft’s Cmd+/ terminal drawer. Each session keeps its own checkout and checkpoints.\n\nUse cargo test -p api limiter to verify [[Rate Limiting]] rules without touching main.",
        backlinks: ["rate-limiting", "architecture-overview"],
        history: [{ id: "c4", author: "External", summary: "Added cargo test shortcut (edited in Zed)", when: "3d ago" }],
      },
    ],
    generalChats: [
      {
        id: "gen-work",
        profile: "Work",
        title: "Daily scratchpad & release checklist",
        messages: [
          { id: "g1", role: "user", text: "Summarize what’s left before tagging v1.0.0." },
          {
            id: "g2",
            role: "agent",
            text: "General Chats run outside any workspace under your Work profile. Remaining items: merge PR #42, verify Homebrew cask checksum, and refresh website captures.",
          },
        ],
      },
      {
        id: "gen-personal",
        profile: "Personal",
        title: "Weekend reading & dotfiles notes",
        messages: [
          { id: "g3", role: "user", text: "Draft a short checklist for auditing my macOS launch agents." },
          {
            id: "g4",
            role: "agent",
            text: "Scoped to your Personal profile: inspect ~/Library/LaunchAgents, verify login items, and prune stale Homebrew services.",
          },
        ],
      },
    ],
  };
}

export function scriptedReply(prompt: string, providerName: string, anchor: string | null): ProtoMessage {
  const lower = prompt.toLowerCase();
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (lower.includes("review") || lower.includes("edge case") || lower.includes("audit")) {
    return {
      id,
      role: "agent",
      tools: [{ tool: "start_review", detail: "Pinned fresh CoW snapshot · zero lock contention", status: "done" }],
      text: `${providerName} (scripted) ran a fresh-context pass${anchor ? ` anchored to ${anchor}` : ""}: burst refill is monotonic, /healthz and /readyz stay exempt, and web retries cap cleanly at 3 attempts.`,
      card: {
        tone: "ok",
        badge: "Review clean",
        text: "0 blocking issues · ready to inspect PR #42",
        actionLabel: "Open PR #42",
        actionTarget: "pr:pr-42",
      },
    };
  }

  if (lower.includes("wiki") || lower.includes("doc")) {
    return {
      id,
      role: "agent",
      tools: [{ tool: "upsert_wiki_entry", detail: "wiki/entries/rate-limiting.md · attributed commit", status: "done" }],
      text: `${providerName} (scripted) updated [[Rate Limiting]] in your Git-backed Wiki with an attributed agent commit. You can inspect the diff or undo it in one click.`,
      card: {
        tone: "info",
        badge: "Wiki updated",
        text: "Rate Limiting · 1 new attributed revision",
        actionLabel: "Open Wiki",
        actionTarget: "wiki:rate-limiting",
      },
    };
  }

  if (lower.includes("test") || lower.includes("terminal") || lower.includes("cargo")) {
    return {
      id,
      role: "agent",
      tools: [{ tool: "run_tests", detail: "cargo test -p api limiter · 4 passed", status: "done" }],
      text: `${providerName} (scripted) verified all rate-limiter unit tests in api and backoff tests in web. Open the Cmd+/ terminal drawer to run commands directly in the checkout.`,
      card: {
        tone: "ok",
        badge: "Tests passing",
        text: "api (4/4) · web (4/4) · checkpoint saved",
        actionLabel: "Toggle Terminal",
        actionTarget: "terminal:open",
      },
    };
  }

  return {
    id,
    role: "agent",
    tools: [
      { tool: "acquire_repo_write_lock", detail: "api · checkpoint before/after captured", status: "done" },
    ],
    text: `${providerName} (scripted) processed your request${anchor ? ` with attached anchor (${anchor})` : ""}: updated api/src/limiter.rs cleanly inside the isolated session checkout without touching main.`,
    card: {
      tone: "ok",
      badge: "Checkpoint saved",
      text: "api/src/limiter.rs updated · diff ready to inspect",
      actionLabel: "View Diff",
      actionTarget: "editor:api/src/limiter.rs",
    },
  };
}
