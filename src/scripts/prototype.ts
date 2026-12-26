import {
  EDITOR_FILES,
  createInitialProtoState,
  scriptedReply,
  type ProtoApproval,
  type ProtoMessage,
  type ProtoSession,
  type ProtoState,
  type ProtoSurface,
  type ProtoThread,
} from "../data/prototypeSeed";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderInlineCode(text: string): string {
  return esc(text).replace(
    /`([^`]+)`/g,
    (_m, code: string) => `<code class="dc-code">${code}</code>`,
  );
}

function renderWikiRich(body: string): string {
  return body
    .split("\n\n")
    .map((para) => {
      const html = renderInlineCode(para).replace(
        /\[\[([^\]]+)\]\]/g,
        (_m, title: string) => {
          const slug = title.toLowerCase().replaceAll(/\s+/g, "-");
          return `<button type="button" class="dc-wiki-link" data-action="open-wiki" data-value="${esc(slug)}">[[${esc(title)}]]</button>`;
        },
      );
      return `<p>${html}</p>`;
    })
    .join("");
}

export function mountDevcroftPrototype(root: HTMLElement) {
  let state: ProtoState = createInitialProtoState();
  let filterQuery = "";
  let sidebarOpen = true;
  let approvalMode: "Auto-approve" | "On request" = "Auto-approve";
  const expandedTools = new Set<string>();
  let streamTimer: number | undefined;

  const activeWorkspace = () =>
    state.workspaces.find((w) => w.id === state.workspaceId) ?? state.workspaces[0];

  const wsSessions = () =>
    state.sessions.filter((s) => s.workspaceId === state.workspaceId);

  const activeSession = (): ProtoSession =>
    wsSessions().find((s) => s.id === state.activeSessionId) ??
    wsSessions()[0] ??
    state.sessions[0];

  const activeThread = (): ProtoThread => {
    const ses = activeSession();
    return ses.threads.find((t) => t.id === state.activeThreadId) ?? ses.threads[0];
  };

  const activeProvider = () =>
    state.providers.find((p) => p.id === state.selectedProviderId) ?? state.providers[0];

  const pendingApprovals = () => {
    const out: Array<{ session: ProtoSession; thread: ProtoThread; approval: ProtoApproval }> = [];
    for (const s of state.sessions) {
      for (const t of s.threads) {
        for (const m of t.messages) {
          if (m.approval && m.approval.status === "pending") {
            out.push({ session: s, thread: t, approval: m.approval });
          }
        }
      }
    }
    return out;
  };

  const unreadPrs = () => state.prs.filter((p) => p.unread);

  function selectSession(sessionId: string, threadId?: string) {
    const found = state.sessions.find((s) => s.id === sessionId);
    if (!found) return;
    state.workspaceId = found.workspaceId;
    state.surface = "sessions";
    state.activeSessionId = found.id;
    state.activeThreadId = threadId ?? found.threads[0].id;
    found.unread = false;
    const thr = found.threads.find((t) => t.id === state.activeThreadId) ?? found.threads[0];
    state.selectedProviderId = thr.providerId;
    state.selectedEffort = thr.effort;
    state.activePopover = "none";
  }

  function sendPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text || state.streaming) return;

    if (state.surface === "general") {
      const chat =
        state.generalChats.find((c) => c.id === state.activeGeneralId) ??
        state.generalChats[0];
      chat.messages.push({ id: `u-${Date.now()}`, role: "user", text });
      state.streaming = true;
      render();
      scrollChatToBottom();
      window.clearTimeout(streamTimer);
      streamTimer = window.setTimeout(() => {
        const provider = activeProvider();
        chat.messages.push({
          id: `a-${Date.now()}`,
          role: "agent",
          text: `${provider.name} (scripted · ${chat.profile} profile): Noted “${text}”. General Chats stay outside any workspace while preserving profile credential isolation and Wiki access.`,
        });
        state.streaming = false;
        render();
        scrollChatToBottom();
      }, 420);
      return;
    }

    const thr = activeThread();
    const anchor = state.attachedAnchor;
    thr.messages.push({
      id: `u-${Date.now()}`,
      role: "user",
      text,
      anchor: anchor ?? undefined,
    });
    state.attachedAnchor = null;
    thr.status = "running";
    state.streaming = true;
    render();
    scrollChatToBottom();

    window.clearTimeout(streamTimer);
    streamTimer = window.setTimeout(() => {
      const provider = activeProvider();
      const reply = scriptedReply(text, provider.name, anchor);
      thr.messages.push(reply);
      thr.status = "idle";
      provider.fiveHourPct = Math.min(96, provider.fiveHourPct + 2);
      if (reply.card?.actionTarget === "wiki:rate-limiting") {
        const entry = state.wiki.find((w) => w.slug === "rate-limiting");
        if (entry) {
          entry.history.unshift({
            id: `c-${Date.now()}`,
            author: "Agent",
            summary: `Updated from prompt: ${text.slice(0, 42)}`,
            when: "Just now",
          });
        }
      }
      state.streaming = false;
      render();
      scrollChatToBottom();
    }, 480);
  }

  function scrollChatToBottom() {
    const el = root.querySelector<HTMLElement>("[data-proto-chat-scroll]");
    if (el) el.scrollTop = el.scrollHeight;
  }

  function runTerminalCommand(raw: string) {
    const cmd = raw.trim();
    if (!cmd) return;
    state.terminalLines.push(`$ ${cmd}`);
    if (cmd === "clear") {
      state.terminalLines = ["devcroft-host PTY attached · cluster-platform/api (devcroft/rate-limit)"];
    } else if (cmd.startsWith("cargo test")) {
      state.terminalLines.push(
        "running 4 tests",
        "test limiter::burst_exhaustion ... ok",
        "test limiter::refill_monotonic ... ok",
        "test routes::healthz_exempt ... ok",
        "test routes::readyz_exempt ... ok",
        "test result: ok. 4 passed; 0 failed in 0.09s",
      );
    } else if (cmd.startsWith("git status")) {
      state.terminalLines.push(
        "On branch devcroft/rate-limit",
        "Changes not staged for commit:",
        "  modified: src/limiter.rs",
        "  modified: src/routes.rs",
      );
    } else if (cmd === "ls") {
      state.terminalLines.push("Cargo.toml  src/limiter.rs  src/routes.rs  tests/");
    } else if (cmd === "help") {
      state.terminalLines.push("Available demo commands: cargo test | git status | ls | clear");
    } else {
      state.terminalLines.push("zsh: demo shell — try 'cargo test', 'git status', 'ls', or 'clear'");
    }
    if (state.terminalLines.length > 26) {
      state.terminalLines = state.terminalLines.slice(-26);
    }
    render();
    const term = root.querySelector<HTMLElement>("[data-proto-term-scroll]");
    if (term) term.scrollTop = term.scrollHeight;
  }

  function renderSidebar(): string {
    const ws = activeWorkspace();
    const q = filterQuery.trim().toLowerCase();

    const filterPlaceholder =
      state.surface === "tasks"
        ? "Filter tasks..."
        : state.surface === "artifacts"
          ? "Filter artifacts..."
          : state.surface === "prs"
            ? "Filter PRs..."
            : state.surface === "editor"
              ? "Filter files..."
              : state.surface === "wiki"
                ? "Search wiki..."
                : "Filter sessions...";

    let listHtml = "";

    if (state.surface === "tasks") {
      const wsTasks = state.tasks.filter(
        (t) =>
          t.workspaceId === ws.id &&
          (!q || t.title.toLowerCase().includes(q) || `#${t.number}`.includes(q)),
      );
      const inProg = wsTasks.filter((t) => t.status === "in_progress");
      const todo = wsTasks.filter((t) => t.status === "todo");
      const done = wsTasks.filter((t) => t.status === "done");

      const group = (label: string, icon: string, items: typeof wsTasks) =>
        items.length
          ? `<div class="dc-sb-group">
              <div class="dc-sb-group-head"><span>⌄ ${icon} ${label}</span><em>${items.length}</em></div>
              ${items
                .map(
                  (t) => `
                <button type="button" class="dc-sb-row ${t.id === state.activeTaskId ? "is-active" : ""} ${t.status === "done" ? "is-done" : ""}" data-action="open-task" data-value="${esc(t.id)}">
                  <span class="dc-sb-row-title">${esc(t.title)}</span>
                </button>`,
                )
                .join("")}
            </div>`
          : "";

      listHtml =
        group("IN PROGRESS", "◐", inProg) +
        group("TO DO", "○", todo) +
        group("DONE", "✓", done);
    } else if (state.surface === "artifacts") {
      const arts = state.artifacts.filter(
        (a) => !q || a.title.toLowerCase().includes(q),
      );
      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>⌄ ARTIFACTS</span><em>${arts.length}</em></div>
          ${arts
            .map(
              (a) => `
            <button type="button" class="dc-sb-row ${a.id === state.activeArtifactId ? "is-active" : ""}" data-action="open-artifact" data-value="${esc(a.id)}">
              <div class="dc-sb-row-line">
                <span class="dc-sb-row-title">${esc(a.title)}</span>
                <span class="dc-sb-time">v${a.latestRev}</span>
              </div>
              <div class="dc-sb-sub">${a.format === "html" ? "Interactive HTML" : "Markdown"}</div>
            </button>`,
            )
            .join("")}
        </div>`;
    } else if (state.surface === "prs") {
      const prs = state.prs.filter(
        (p) => !q || p.title.toLowerCase().includes(q),
      );
      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>⌄ OPEN PULL REQUESTS</span><em>${prs.length}</em></div>
          ${prs
            .map(
              (p) => `
            <button type="button" class="dc-sb-row ${p.id === state.activePrId ? "is-active" : ""}" data-action="open-pr" data-value="${esc(p.id)}">
              <div class="dc-sb-row-line">
                <span class="dc-sb-row-title">#${p.number} ${esc(p.title)}</span>
                <span class="dc-sb-time">${esc(p.repo)}</span>
              </div>
              <div class="dc-sb-sub"><span class="dc-amber-dot"></span> ${esc(p.checks)}</div>
            </button>`,
            )
            .join("")}
        </div>`;
    } else if (state.surface === "editor") {
      const files = Object.keys(EDITOR_FILES).filter(
        (f) => !q || f.toLowerCase().includes(q),
      );
      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>⌄ CHANGED FILES</span><em>${files.length}</em></div>
          ${files
            .map(
              (f) => `
            <button type="button" class="dc-sb-row ${f === state.activeEditorFile ? "is-active" : ""}" data-action="select-file" data-value="${esc(f)}">
              <div class="dc-sb-row-line">
                <span class="dc-sb-row-title">${esc(f.split("/").pop() ?? f)}</span>
                <span class="dc-sb-time">${esc(f.split("/")[0])}</span>
              </div>
              <div class="dc-sb-sub">${esc(f)}</div>
            </button>`,
            )
            .join("")}
        </div>`;
    } else if (state.surface === "wiki") {
      const entries = state.wiki.filter(
        (w) => !q || w.title.toLowerCase().includes(q) || w.body.toLowerCase().includes(q),
      );
      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>⌄ GLOBAL WIKI</span><em>${entries.length}</em></div>
          ${entries
            .map(
              (w) => `
            <button type="button" class="dc-sb-row ${w.slug === state.activeWikiSlug ? "is-active" : ""}" data-action="open-wiki" data-value="${esc(w.slug)}">
              <div class="dc-sb-row-line">
                <span class="dc-sb-row-title">${esc(w.title)}</span>
                <span class="dc-sb-time">${w.backlinks.length} links</span>
              </div>
              <div class="dc-sb-sub">${w.tags.map((t) => `#${t}`).join(" ")}</div>
            </button>`,
            )
            .join("")}
        </div>`;
    } else if (state.surface === "general") {
      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>⌄ GENERAL CHATS</span><em>${state.generalChats.length}</em></div>
          ${state.generalChats
            .map(
              (c) => `
            <button type="button" class="dc-sb-row ${c.id === state.activeGeneralId ? "is-active" : ""}" data-action="select-general" data-value="${esc(c.id)}">
              <div class="dc-sb-row-line">
                <span class="dc-sb-row-title">${esc(c.title)}</span>
                <span class="dc-sb-time">${esc(c.profile)}</span>
              </div>
            </button>`,
            )
            .join("")}
        </div>`;
    } else {
      const sessions = wsSessions().filter(
        (s) => !q || s.title.toLowerCase().includes(q),
      );
      const today = sessions.slice(0, 3);
      const earlier = sessions.slice(3);

      const renderSesRow = (s: ProtoSession) => {
        const waiting = s.threads.some((t) => t.status === "waiting");
        const hasChanges = s.checkouts.length > 0;
        const active = state.surface === "sessions" && s.id === state.activeSessionId;
        return `
          <button type="button" class="dc-sb-row ${active ? "is-active" : ""}" data-action="select-session" data-value="${esc(s.id)}">
            <div class="dc-sb-row-line">
              <span class="dc-sb-row-title">${esc(s.title)}</span>
              <span class="dc-sb-time">${esc(s.updated)}</span>
            </div>
            ${
              waiting
                ? `<div class="dc-sb-sub"><span class="dc-amber-dot"></span> needs attention</div>`
                : hasChanges
                  ? `<div class="dc-sb-sub"><span class="dc-amber-dot"></span> uncommitted changes</div>`
                  : ""
            }
          </button>`;
      };

      listHtml = `
        <div class="dc-sb-group">
          <div class="dc-sb-group-head"><span>TODAY <em>${today.length}</em></span><span>⌄</span></div>
          ${today.map(renderSesRow).join("")}
        </div>
        ${
          earlier.length
            ? `<div class="dc-sb-group">
                <div class="dc-sb-group-head"><span>YESTERDAY <em>${earlier.length}</em></span><span>⌄</span></div>
                ${earlier.map(renderSesRow).join("")}
              </div>`
            : ""
        }
      `;
    }

    return `
      <aside class="dc-sidebar" aria-label="Workspace sidebar">
        <div class="dc-sb-top">
          <span class="mock-traffic" aria-hidden="true">
            <i class="tl-close"></i><i class="tl-min"></i><i class="tl-max"></i>
          </span>
          <button type="button" class="dc-ws-trigger" data-action="toggle-popover" data-value="workspaces">
            <strong>${esc(ws.name)}</strong>
            <span>${esc(ws.profile)} ⌄</span>
          </button>
        </div>

        <div class="dc-sb-search">
          <span class="dc-search-icon" aria-hidden="true">⌕</span>
          <input
            type="text"
            class="dc-search-input"
            placeholder="${esc(filterPlaceholder)}"
            value="${esc(filterQuery)}"
            data-proto-filter
          />
          <kbd class="dc-sb-kbd">⌘K</kbd>
        </div>

        <div class="dc-sb-scroll">${listHtml}</div>

        <div class="dc-sb-foot">
          <button type="button" class="dc-sb-foot-btn ${state.surface === "wiki" ? "is-active" : ""}" data-action="set-surface" data-value="wiki">
            <span>Wiki</span>
            <em>${state.wiki.length}</em>
          </button>
          <button type="button" class="dc-sb-foot-btn ${state.surface === "general" ? "is-active" : ""}" data-action="set-surface" data-value="general">
            <span>General Chats</span>
          </button>
        </div>
      </aside>
    `;
  }

  function renderMessage(msg: ProtoMessage): string {
    if (msg.role === "system") {
      return `<div class="dc-sys-note">${esc(msg.text)}</div>`;
    }
    if (msg.role === "user") {
      return `
        <div class="dc-user-row">
          <div class="dc-user-bubble">
            ${msg.anchor ? `<div class="dc-anchor-tag">⚓ ${esc(msg.anchor)}</div>` : ""}
            <div>${renderInlineCode(msg.text)}</div>
          </div>
        </div>
      `;
    }

    const isExpanded = expandedTools.has(msg.id);
    const activityHtml = msg.tools?.length
      ? `<div class="dc-activity">
          <button type="button" class="dc-activity-toggle" data-action="toggle-tools" data-value="${esc(msg.id)}">
            <span>${isExpanded ? "⌄" : "›"}</span>
            <span>Worked for 1m 42s · ${msg.tools.length} tool${msg.tools.length > 1 ? "s" : ""} · checkpoint saved</span>
          </button>
          ${
            isExpanded
              ? `<div class="dc-tool-list">
                  ${msg.tools
                    .map(
                      (t) =>
                        `<div class="dc-tool-item"><code>${esc(t.tool)}</code><span>${esc(t.detail)}</span></div>`,
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>`
      : "";

    const cardHtml = msg.card
      ? `<div class="dc-inline-card">
          <span class="dc-tag dc-tag-${msg.card.tone}">${esc(msg.card.badge)}</span>
          <span class="dc-inline-card-text">${renderInlineCode(msg.card.text)}</span>
          ${
            msg.card.actionLabel && msg.card.actionTarget
              ? `<button type="button" class="dc-pill-action" data-action="card-jump" data-value="${esc(msg.card.actionTarget)}">${esc(msg.card.actionLabel)}</button>`
              : ""
          }
        </div>`
      : "";

    let approvalHtml = "";
    if (msg.approval) {
      const ap = msg.approval;
      if (ap.status === "pending" && ap.kind === "permission") {
        approvalHtml = `
          <div class="dc-approval-card">
            <div class="dc-approval-top">
              <span class="dc-tag dc-tag-warn">Approval required</span>
              <strong>${esc(ap.title)}</strong>
            </div>
            <code class="dc-approval-cmd">${esc(ap.detail)}</code>
            <div class="dc-approval-btns">
              <button type="button" class="dc-btn-solid" data-action="resolve-approval" data-id="${esc(ap.id)}" data-value="approved">Approve &amp; Run</button>
              <button type="button" class="dc-pill-action" data-action="resolve-approval" data-id="${esc(ap.id)}" data-value="denied">Deny</button>
            </div>
          </div>`;
      } else if (ap.status === "pending" && ap.kind === "question") {
        approvalHtml = `
          <div class="dc-approval-card">
            <div class="dc-approval-top">
              <span class="dc-tag dc-tag-info">Question</span>
              <strong>${esc(ap.title)}</strong>
            </div>
            <div class="dc-muted-sm">${esc(ap.detail)}</div>
            <div class="dc-q-options">
              ${(ap.options ?? [])
                .map(
                  (opt) =>
                    `<button type="button" class="dc-q-btn" data-action="answer-question" data-id="${esc(ap.id)}" data-value="${esc(opt)}">${esc(opt)}</button>`,
                )
                .join("")}
            </div>
          </div>`;
      } else {
        const tone = ap.status === "denied" ? "warn" : "ok";
        const label =
          ap.status === "approved"
            ? "Approved"
            : ap.status === "denied"
              ? "Denied"
              : `Answered: ${ap.answer ?? ""}`;
        approvalHtml = `<div class="dc-inline-card"><span class="dc-tag dc-tag-${tone}">${esc(label)}</span><span class="dc-inline-card-text">${esc(ap.title)}</span></div>`;
      }
    }

    return `
      <div class="dc-agent-turn">
        ${activityHtml}
        <p class="dc-agent-prose">${renderInlineCode(msg.text)}</p>
        ${cardHtml}
        ${approvalHtml}
      </div>
    `;
  }

  function renderSessionMain(): string {
    const ses = activeSession();
    const thr = activeThread();
    const provider = activeProvider();
    const branch = ses.checkouts[0]?.branch ?? "read-only mirrors";

    return `
      <div class="dc-canvas-scroll" data-proto-chat-scroll>
        <div class="dc-session-head">
          <h2>${esc(ses.title)}</h2>
          <div class="dc-session-branch">
            <span>⎇ ${esc(branch)}</span>
            ${
              thr.kind !== "main"
                ? `<span class="dc-tag dc-tag-info">${esc(thr.label)}</span>`
                : ""
            }
          </div>
        </div>

        <div class="dc-turns">
          ${thr.messages.map(renderMessage).join("")}
          ${
            state.streaming
              ? `<div class="dc-agent-turn dc-streaming"><span class="dc-dot dc-dot-running"></span> ${esc(provider.name)} is working…</div>`
              : ""
          }
        </div>
      </div>

      <form class="dc-composer-wrap" data-proto-composer>
        <div class="dc-composer-box">
          ${
            state.attachedAnchor
              ? `<div class="dc-attached-banner">
                  <span>⚓ ${esc(state.attachedAnchor)}</span>
                  <button type="button" data-action="clear-anchor" aria-label="Remove anchor">×</button>
                </div>`
              : ""
          }
          <input
            type="text"
            class="dc-composer-input"
            name="prompt"
            placeholder="Ask anything. @ files, $ artifacts, [[wiki]], / commands"
            autocomplete="off"
          />
          <div class="dc-composer-bar">
            <div class="dc-composer-left">
              <button type="button" class="dc-icon-ghost" data-action="quick-prompt" data-value="Run a fresh CoW review on the edge cases" title="Quick CoW review prompt">+</button>
              <button type="button" class="dc-auto-pill" data-action="toggle-approval-mode">
                <span class="dc-amber-spark">☀</span>
                <span>${esc(approvalMode)} ⌄</span>
              </button>
            </div>
            <div class="dc-composer-right">
              <span class="dc-ctx-ring" title="Context window">◔ 14%</span>
              <button type="button" class="dc-model-btn" data-action="toggle-popover" data-value="providers">
                <img src="${esc(provider.icon)}" width="13" height="13" alt="" />
                <strong>${esc(provider.name)}</strong>
                <span>· ${esc(state.selectedEffort)} ⌄</span>
              </button>
              <button type="submit" class="dc-send-circle" aria-label="Send prompt" ${state.streaming ? "disabled" : ""}>↑</button>
            </div>
          </div>
        </div>
      </form>
    `;
  }

  function renderTasksMain(): string {
    const wsTasks = state.tasks.filter((t) => t.workspaceId === state.workspaceId);
    const task = wsTasks.find((t) => t.id === state.activeTaskId) ?? wsTasks[0];
    if (!task) return `<div class="dc-canvas-scroll"><p class="dc-muted-sm">No tasks yet.</p></div>`;
    const done = task.checklist.filter((c) => c.done).length;
    const total = task.checklist.length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    return `
      <div class="dc-canvas-scroll">
        <div class="dc-task-head">
          <h2>${esc(task.title)}</h2>
          <div class="dc-task-meta-bar">
            <div class="dc-task-meta-left">
              <span>#${task.number}</span>
              <span class="dc-status-dot">• ${esc(task.status === "in_progress" ? "In Progress" : task.status === "done" ? "Done" : "To Do")} ⌄</span>
              <span>Updated 12m</span>
            </div>
            <div class="dc-task-meta-actions">
              ${
                task.linkedSessionId
                  ? `<button type="button" class="dc-outline-btn" data-action="select-session" data-value="${esc(task.linkedSessionId)}">💬 Open session</button>`
                  : `<button type="button" class="dc-btn-solid" data-action="new-session-from-task" data-value="${esc(task.id)}">▶ Start task #${task.number}</button>`
              }
            </div>
          </div>
        </div>

        <p class="dc-agent-prose">${renderInlineCode(task.description)}</p>

        <div class="dc-subtasks-head">
          <div class="dc-subtasks-left">
            <strong>Subtasks</strong>
            <span>${done}/${total}</span>
            <div class="dc-slim-bar"><span style="width:${pct}%"></span></div>
          </div>
          <span class="dc-muted-sm">Click any item to toggle</span>
        </div>

        <div class="dc-subtask-list">
          ${task.checklist
            .map(
              (item, idx) => `
              <button type="button" class="dc-subtask-row ${item.done ? "is-done" : ""}" data-action="toggle-check" data-id="${esc(task.id)}" data-index="${idx}">
                <span class="dc-check-circle">${item.done ? "✓" : ""}</span>
                <span class="dc-subtask-num">#${idx + 1}</span>
                <span class="dc-subtask-title">${esc(item.text)}</span>
                <span class="dc-subtask-stat">${item.done ? "Done ›" : "To do ›"}</span>
              </button>`,
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function renderArtifactsMain(): string {
    const art =
      state.artifacts.find((a) => a.id === state.activeArtifactId) ?? state.artifacts[0];
    const rev =
      art.revisions.find((r) => r.rev === state.activeArtifactRev) ??
      art.revisions[art.revisions.length - 1];

    return `
      <div class="dc-canvas-scroll">
        <div class="dc-task-head">
          <h2>${esc(art.title)}</h2>
          <div class="dc-task-meta-bar">
            <div class="dc-task-meta-left">
              <span class="dc-tag dc-tag-info">${art.format === "html" ? "Sandboxed WKWebView HTML" : "Versioned Markdown"}</span>
              <span>${esc(rev.summary)}</span>
            </div>
            <div class="dc-seg-pill">
              ${art.revisions
                .map(
                  (r) =>
                    `<button type="button" class="${r.rev === rev.rev ? "is-on" : ""}" data-action="select-rev" data-value="${r.rev}">v${r.rev}</button>`,
                )
                .join("")}
            </div>
          </div>
        </div>

        ${
          art.format === "markdown"
            ? `<div class="dc-art-paras">
                ${rev.paragraphs
                  .map(
                    (para, i) => `
                  <div class="dc-art-para">
                    <p>${renderInlineCode(para)}</p>
                    <button type="button" class="dc-pill-action" data-action="attach-anchor" data-value="${esc(`${art.title} v${rev.rev} · §${i + 1}: ${para.slice(0, 42)}…`)}">Attach to chat ↗</button>
                  </div>`,
                  )
                  .join("")}
              </div>`
            : `<div class="dc-html-sim">
                <div class="dc-sim-top">
                  <strong>Token Bucket Interactive Explainer</strong>
                  <span class="dc-tag ${state.bucketTokens > 0 ? "dc-tag-ok" : "dc-tag-warn"}">${state.bucketTokens} / 5 tokens</span>
                </div>
                <div class="dc-bucket-row">
                  ${[0, 1, 2, 3, 4]
                    .map((i) => `<span class="dc-bucket-cell ${i < state.bucketTokens ? "is-full" : ""}"></span>`)
                    .join("")}
                </div>
                <div class="dc-approval-btns">
                  <button type="button" class="dc-btn-solid" data-action="bucket-req">Send API Request</button>
                  <button type="button" class="dc-pill-action" data-action="bucket-burst">Burst 3×</button>
                  <button type="button" class="dc-pill-action" data-action="bucket-health">GET /healthz (exempt)</button>
                  <button type="button" class="dc-pill-action" data-action="bucket-refill">Refill</button>
                  <button type="button" class="dc-pill-action" data-action="attach-anchor" data-value="Token Bucket Explainer · burst=5 refill=1/s">Attach element ↗</button>
                </div>
                <div class="dc-sim-log">
                  ${state.bucketLog.slice(-4).map((l) => `<div>${esc(l)}</div>`).join("")}
                </div>
              </div>`
        }
      </div>
    `;
  }

  function renderPrMain(): string {
    const pr = state.prs.find((p) => p.id === state.activePrId) ?? state.prs[0];
    pr.unread = false;
    const file = pr.files[0];

    return `
      <div class="dc-canvas-scroll">
        <div class="dc-task-head">
          <h2>#${pr.number} ${esc(pr.title)}</h2>
          <div class="dc-task-meta-bar">
            <div class="dc-task-meta-left">
              <span class="dc-tag dc-tag-ok">${esc(pr.checks)}</span>
              <span>${esc(pr.repo)} · ${esc(pr.branch)}</span>
            </div>
            <button type="button" class="dc-outline-btn" data-action="toggle-watch" data-value="${esc(pr.id)}">
              ${pr.watched ? "★ Watching" : "☆ Watch"}
            </button>
          </div>
        </div>

        <div class="dc-code-block">
          <div class="dc-code-head">
            <span>${esc(file.path)}</span>
            <span class="dc-diff-stat"><em>+${file.added}</em> <b class="dc-del">-${file.deleted}</b></span>
          </div>
          ${file.lines
            .map(
              (l) =>
                `<div class="dc-code-line dc-line-${l.type}"><span class="dc-ln">${esc(l.num)}</span><span>${esc(l.code)}</span></div>`,
            )
            .join("")}
        </div>

        <div class="dc-approval-card">
          <div class="dc-approval-top">
            <span class="dc-tag ${pr.draft.status === "submitted" ? "dc-tag-ok" : pr.draft.status === "discarded" ? "dc-tag-warn" : "dc-tag-info"}">
              ${
                pr.draft.status === "draft"
                  ? "Agent draft · local only"
                  : pr.draft.status === "submitted"
                    ? "Submitted to GitHub review (simulated)"
                    : "Draft discarded"
              }
            </span>
            <span class="dc-muted-sm">${esc(pr.draft.file)}:${pr.draft.line}</span>
          </div>
          ${
            pr.draft.status === "draft"
              ? `<p class="dc-agent-prose">${renderInlineCode(pr.draft.body)}</p>
                <div class="dc-approval-btns">
                  <button type="button" class="dc-btn-solid" data-action="pr-draft" data-value="submitted">Submit GitHub Review</button>
                  <button type="button" class="dc-pill-action" data-action="pr-draft" data-value="discarded">Discard</button>
                </div>`
              : `<button type="button" class="dc-pill-action" data-action="pr-draft" data-value="draft">Restore draft</button>`
          }
        </div>
      </div>
    `;
  }

  function renderEditorMain(): string {
    const key = EDITOR_FILES[state.activeEditorFile] ? state.activeEditorFile : "api/src/limiter.rs";
    const file = EDITOR_FILES[key];

    return `
      <div class="dc-canvas-scroll">
        <div class="dc-task-meta-bar" style="margin-bottom:12px">
          <div class="dc-task-meta-left">
            <strong>${esc(key)}</strong>
            <span>devcroft/rate-limit</span>
          </div>
          <div class="dc-task-meta-actions">
            <div class="dc-seg-pill">
              <button type="button" class="${state.editorMode === "diff" ? "is-on" : ""}" data-action="editor-mode" data-value="diff">Diff</button>
              <button type="button" class="${state.editorMode === "editor" ? "is-on" : ""}" data-action="editor-mode" data-value="editor">Editor</button>
            </div>
            <button type="button" class="dc-outline-btn" data-action="attach-anchor" data-value="${esc(`${key} (lines 9–12)`)}">Ask in chat ↗</button>
          </div>
        </div>

        <div class="dc-code-block">
          ${
            state.editorMode === "diff"
              ? file.diff
                  .map(
                    (l) =>
                      `<div class="dc-code-line dc-line-${l.type}"><span class="dc-ln">${esc(l.num)}</span><span>${esc(l.code)}</span></div>`,
                  )
                  .join("")
              : file.code
                  .map(
                    (line, idx) =>
                      `<div class="dc-code-line dc-line-ctx"><span class="dc-ln">${String(idx + 1).padStart(2, " ")}</span><span>${esc(line)}</span></div>`,
                  )
                  .join("")
          }
        </div>
      </div>
    `;
  }

  function renderWikiMain(): string {
    const entry =
      state.wiki.find((w) => w.slug === state.activeWikiSlug) ?? state.wiki[0];

    return `
      <div class="dc-canvas-scroll">
        <div class="dc-task-head">
          <h2>${esc(entry.title)}</h2>
          <div class="dc-task-meta-bar">
            <div class="dc-task-meta-left">
              ${entry.tags.map((t) => `<span class="dc-tag dc-tag-info">#${esc(t)}</span>`).join("")}
            </div>
            <div class="dc-seg-pill">
              <button type="button" class="${state.wikiView === "rich" ? "is-on" : ""}" data-action="wiki-view" data-value="rich">Rich</button>
              <button type="button" class="${state.wikiView === "raw" ? "is-on" : ""}" data-action="wiki-view" data-value="raw">Markdown</button>
            </div>
          </div>
        </div>

        ${
          state.wikiView === "rich"
            ? `<div class="dc-wiki-prose">${renderWikiRich(entry.body)}</div>`
            : `<pre class="dc-wiki-raw"><code>---\ntitle: ${esc(entry.title)}\ntags: [${entry.tags.map(esc).join(", ")}]\n---\n\n${esc(entry.body)}</code></pre>`
        }
      </div>
    `;
  }

  function renderGeneralMain(): string {
    const chat =
      state.generalChats.find((c) => c.id === state.activeGeneralId) ??
      state.generalChats[0];
    const provider = activeProvider();

    return `
      <div class="dc-canvas-scroll" data-proto-chat-scroll>
        <div class="dc-session-head">
          <h2>${esc(chat.title)}</h2>
          <div class="dc-session-branch">
            <span class="dc-tag dc-tag-warn">Host access · ${esc(chat.profile)} profile</span>
          </div>
        </div>
        <div class="dc-turns">
          ${chat.messages.map(renderMessage).join("")}
          ${state.streaming ? `<div class="dc-agent-turn dc-streaming"><span class="dc-dot dc-dot-running"></span> ${esc(provider.name)} is replying…</div>` : ""}
        </div>
      </div>
      <form class="dc-composer-wrap" data-proto-composer>
        <div class="dc-composer-box">
          <input type="text" class="dc-composer-input" name="prompt" placeholder="Ask a standalone ${esc(chat.profile)} profile question…" autocomplete="off" />
          <div class="dc-composer-bar">
            <span class="dc-muted-sm">Outside workspace · Wiki enabled</span>
            <button type="submit" class="dc-send-circle" aria-label="Send" ${state.streaming ? "disabled" : ""}>↑</button>
          </div>
        </div>
      </form>
    `;
  }

  function renderInspector(): string {
    if (state.surface === "tasks") {
      const wsTasks = state.tasks.filter((t) => t.workspaceId === state.workspaceId);
      const task = wsTasks.find((t) => t.id === state.activeTaskId) ?? wsTasks[0];
      const linkedSes = task?.linkedSessionId
        ? state.sessions.find((s) => s.id === task.linkedSessionId)
        : undefined;
      return `
        <aside class="dc-inspector" aria-label="Task inspector">
          <div class="dc-insp-titlebar">Task</div>
          <div class="dc-insp-card">
            <div class="dc-insp-head">
              <span>⌄ Sessions <em>${linkedSes ? 1 : 0}</em></span>
              <button type="button" class="dc-insp-link" data-action="new-session-from-task" data-value="${esc(task?.id ?? "")}">+ New</button>
            </div>
            ${
              linkedSes
                ? `<button type="button" class="dc-insp-item is-active" data-action="select-session" data-value="${esc(linkedSes.id)}">
                    <strong>• ${esc(linkedSes.title)}</strong>
                    <span>${linkedSes.checkouts.length} repos · ${esc(linkedSes.updated)}</span>
                  </button>`
                : `<div class="dc-muted-sm">No linked sessions yet.</div>`
            }
          </div>
        </aside>
      `;
    }

    if (state.surface === "wiki") {
      const entry =
        state.wiki.find((w) => w.slug === state.activeWikiSlug) ?? state.wiki[0];
      return `
        <aside class="dc-inspector" aria-label="Wiki inspector">
          <div class="dc-insp-titlebar">Wiki</div>
          <div class="dc-insp-card">
            <div class="dc-insp-head"><span>⌄ Backlinks <em>${entry.backlinks.length}</em></span></div>
            ${entry.backlinks
              .map((slug) => {
                const target = state.wiki.find((w) => w.slug === slug);
                return target
                  ? `<button type="button" class="dc-insp-item" data-action="open-wiki" data-value="${esc(slug)}"><strong>[[${esc(target.title)}]]</strong></button>`
                  : "";
              })
              .join("")}
          </div>
          <div class="dc-insp-card">
            <div class="dc-insp-head"><span>⌄ Git History <em>${entry.history.length}</em></span></div>
            ${entry.history
              .map(
                (h, idx) => `
              <div class="dc-insp-item">
                <div class="dc-insp-row">
                  <strong>${esc(h.author)}</strong>
                  <span>${esc(h.when)}</span>
                </div>
                <span>${esc(h.summary)}</span>
                ${
                  idx === 0 && entry.history.length > 1
                    ? `<button type="button" class="dc-pill-action" style="margin-top:4px;align-self:flex-start" data-action="undo-wiki" data-value="${esc(entry.slug)}">Undo commit</button>`
                    : ""
                }
              </div>`,
              )
              .join("")}
          </div>
        </aside>
      `;
    }

    const ses = activeSession();
    const thr = activeThread();

    return `
      <aside class="dc-inspector" aria-label="Session inspector">
        <div class="dc-insp-titlebar">Session</div>

        <div class="dc-insp-card">
          <div class="dc-insp-head">
            <span>⌄ Threads <em>${ses.threads.length}</em></span>
            <button type="button" class="dc-insp-link" data-action="select-thread" data-value="${esc(ses.threads[1]?.id ?? ses.threads[0].id)}">+ Child</button>
          </div>
          ${ses.threads
            .map((t) => {
              const p = state.providers.find((x) => x.id === t.providerId);
              return `
              <button type="button" class="dc-insp-item ${t.id === thr.id ? "is-active" : ""}" data-action="select-thread" data-value="${esc(t.id)}">
                <strong>${t.status === "waiting" ? "◔" : "✓"} ${esc(t.label)}</strong>
                <span>• ${esc(p?.name ?? t.providerId)}</span>
              </button>`;
            })
            .join("")}
        </div>

        <div class="dc-insp-card">
          <div class="dc-insp-head">
            <span>⌄ Repositories <em>${ses.checkouts.length}</em></span>
            <button type="button" class="dc-insp-link" data-action="set-surface" data-value="editor">Diff</button>
          </div>
          ${
            ses.checkouts.length
              ? ses.checkouts
                  .map(
                    (c) => `
                  <button type="button" class="dc-insp-item" data-action="open-repo-diff" data-value="${esc(c.repo)}">
                    <div class="dc-insp-row">
                      <strong>${c.lockedBy ? "🔒" : "📁"} ${esc(c.repo)}</strong>
                      <span class="dc-diff-stat"><em>+${c.added}</em> <b class="dc-del">-${c.deleted}</b></span>
                    </div>
                    <span>⎇ ${esc(c.base)} → ${esc(c.branch)}</span>
                  </button>`,
                  )
                  .join("")
              : `<div class="dc-muted-sm">Read-only mirrors until edit.</div>`
          }
        </div>

        <div class="dc-insp-card">
          <div class="dc-insp-head">
            <span>⌄ Pull Requests <em>${state.prs.length}</em></span>
          </div>
          ${state.prs
            .map(
              (pr) => `
            <button type="button" class="dc-insp-item" data-action="open-pr" data-value="${esc(pr.id)}">
              <strong>⎇ #${pr.number} ${esc(pr.title)}</strong>
              <div class="dc-insp-row">
                <span>✓ ${esc(pr.repo)}</span>
                <span class="dc-pr-badge">${pr.draft.status === "submitted" ? "reviewed" : "open"} ↗</span>
              </div>
            </button>`,
            )
            .join("")}
        </div>
      </aside>
    `;
  }

  function renderPopover(): string {
    if (state.activePopover === "none") return "";

    if (state.activePopover === "workspaces") {
      return `
        <div class="dc-popover dc-pop-left">
          <div class="dc-pop-label">WORKSPACES</div>
          ${state.workspaces
            .map(
              (w) => `
            <button type="button" class="dc-pop-item ${w.id === state.workspaceId ? "is-on" : ""}" data-action="select-workspace" data-value="${esc(w.id)}">
              <div>
                <strong>${esc(w.name)}</strong>
                <div class="dc-muted-sm">${esc(w.profile)} · ${w.repos.join(", ")}</div>
              </div>
              <span class="dc-tag dc-tag-info">${esc(w.profile)}</span>
            </button>`,
            )
            .join("")}
        </div>`;
    }

    if (state.activePopover === "agents" || state.activePopover === "inbox") {
      const pending = pendingApprovals();
      const prs = state.prs;
      return `
        <div class="dc-popover dc-pop-right">
          <div class="dc-pop-label">AGENTS &amp; INBOX (${pending.length + unreadPrs().length})</div>
          ${pending
            .map(
              (p) => `
            <button type="button" class="dc-pop-item" data-action="select-session" data-value="${esc(p.session.id)}">
              <div>
                <strong>${esc(p.approval.title)}</strong>
                <div class="dc-muted-sm">${esc(p.session.title)}</div>
              </div>
              <span class="dc-tag dc-tag-warn">${p.approval.kind === "permission" ? "Approve" : "Answer"}</span>
            </button>`,
            )
            .join("")}
          ${prs
            .map(
              (pr) => `
            <button type="button" class="dc-pop-item" data-action="open-pr" data-value="${esc(pr.id)}">
              <div>
                <strong>PR #${pr.number} · ${esc(pr.title)}</strong>
                <div class="dc-muted-sm">${esc(pr.checks)}</div>
              </div>
              <span class="dc-tag ${pr.unread ? "dc-tag-info" : "dc-tag-ok"}">${pr.unread ? "New" : "PR"}</span>
            </button>`,
            )
            .join("")}
        </div>`;
    }

    if (state.activePopover === "providers") {
      return `
        <div class="dc-popover dc-pop-bottom">
          <div class="dc-pop-label">PROVIDER &amp; EFFORT</div>
          ${state.providers
            .map(
              (p) => `
            <button type="button" class="dc-pop-item ${p.id === state.selectedProviderId ? "is-on" : ""}" data-action="select-provider" data-value="${esc(p.id)}">
              <div class="dc-pop-prov">
                <img src="${esc(p.icon)}" width="14" height="14" alt="" />
                <div>
                  <strong>${esc(p.name)}</strong>
                  <div class="dc-muted-sm">${esc(p.model)} · 5h ${p.fiveHourPct}% · 7d ${p.sevenDayPct}%</div>
                </div>
              </div>
              <span class="dc-muted-sm">${esc(p.contextLabel)}</span>
            </button>`,
            )
            .join("")}
          <div class="dc-effort-row">
            ${(["low", "medium", "high"] as const)
              .map(
                (eff) =>
                  `<button type="button" class="${state.selectedEffort === eff ? "is-on" : ""}" data-action="select-effort" data-value="${eff}">${eff}</button>`,
              )
              .join("")}
          </div>
        </div>`;
    }

    return "";
  }

  function render() {
    const ws = activeWorkspace();
    const ses = activeSession();
    const provider = activeProvider();
    const attentionCount = pendingApprovals().length + unreadPrs().length;
    const centerPills: Array<{ key: ProtoSurface; label: string }> = [
      { key: "sessions", label: "Sessions" },
      { key: "tasks", label: "Tasks" },
      { key: "prs", label: "PRs" },
      { key: "artifacts", label: "Artifacts" },
      { key: "editor", label: "Editor" },
    ];

    let mainHtml = "";
    switch (state.surface) {
      case "sessions":
        mainHtml = renderSessionMain();
        break;
      case "tasks":
        mainHtml = renderTasksMain();
        break;
      case "artifacts":
        mainHtml = renderArtifactsMain();
        break;
      case "prs":
        mainHtml = renderPrMain();
        break;
      case "editor":
        mainHtml = renderEditorMain();
        break;
      case "wiki":
        mainHtml = renderWikiMain();
        break;
      case "general":
        mainHtml = renderGeneralMain();
        break;
    }

    const newLabel = state.surface === "tasks" ? "+ New Task" : "+ New Session";
    const newAction = state.surface === "tasks" ? "new-task" : "new-session";
    const branchLabel = ses.checkouts[0]?.branch ?? `${ws.name}/main`;
    const surfaceLabel =
      state.surface === "prs"
        ? "PRs"
        : state.surface.charAt(0).toUpperCase() + state.surface.slice(1);

    root.innerHTML = `
      <div class="dc-window ${sidebarOpen ? "" : "no-sidebar"} ${state.inspectorOpen ? "" : "no-inspector"}">
        ${sidebarOpen ? renderSidebar() : ""}

        <div class="dc-center">
          <div class="dc-topbar">
            <div class="dc-topbar-left">
              <button type="button" class="dc-glass-circle" data-action="toggle-sidebar" title="Toggle sidebar" aria-label="Toggle sidebar">◫</button>
              <button type="button" class="dc-glass-pill" data-action="${newAction}">${newLabel}</button>
            </div>

            <div class="dc-nav-capsule" role="tablist" aria-label="Workspace views">
              ${centerPills
                .map(
                  (p) => `
                  <button type="button" role="tab" class="${state.surface === p.key ? "is-on" : ""}" aria-selected="${state.surface === p.key}" data-action="set-surface" data-value="${p.key}">${p.label}</button>`,
                )
                .join("")}
            </div>

            <div class="dc-topbar-right">
              <button type="button" class="dc-glass-circle ${state.terminalOpen ? "is-on" : ""}" data-action="toggle-terminal" title="Toggle terminal drawer (⌘/)" aria-label="Toggle terminal">&gt;_</button>
              <button type="button" class="dc-usage-inbox-pill" data-action="toggle-popover" data-value="inbox" title="Usage &amp; Inbox">
                <img src="${esc(provider.icon)}" width="12" height="12" alt="" />
                <span>${provider.fiveHourPct}%</span>
                <span class="dc-vsep"></span>
                <span>📥${attentionCount ? ` ${attentionCount}` : ""}</span>
              </button>
              <button type="button" class="dc-glass-circle ${state.inspectorOpen ? "is-on" : ""}" data-action="toggle-inspector" title="Toggle inspector" aria-label="Toggle inspector">◫</button>
            </div>
          </div>

          ${mainHtml}

          ${
            state.terminalOpen
              ? `<div class="dc-terminal" aria-label="Integrated Ghostty terminal drawer">
                  <div class="dc-term-head">
                    <span><strong>libghostty-vt</strong> · ${esc(ws.name)}/${esc(ws.repos[0] ?? "repo")}</span>
                    <div class="dc-term-presets">
                      <button type="button" data-action="term-preset" data-value="cargo test">cargo test</button>
                      <button type="button" data-action="term-preset" data-value="git status">git status</button>
                      <button type="button" data-action="term-preset" data-value="clear">clear</button>
                      <button type="button" data-action="toggle-terminal" aria-label="Close terminal">×</button>
                    </div>
                  </div>
                  <div class="dc-term-body" data-proto-term-scroll>
                    ${state.terminalLines.map((l) => `<div>${esc(l)}</div>`).join("")}
                  </div>
                  <form class="dc-term-form" data-proto-term-form>
                    <span>$</span>
                    <input type="text" name="cmd" placeholder="Type cargo test, git status, ls, or clear…" autocomplete="off" />
                  </form>
                </div>`
              : ""
          }

          <div class="dc-statusbar" aria-hidden="true">
            <div class="dc-sb-left">
              <span class="dc-mode-pill">• NORMAL</span>
              <span><b>j/k</b> Move</span>
              <span><b>s</b> Search</span>
              <span><b>t</b> Tasks</span>
              <span><b>p</b> PRs</span>
              <span><b>a</b> Artifacts</span>
            </div>
            <div class="dc-sb-right">
              <span class="dc-sb-branch">${esc(branchLabel)}</span>
              <span>• Sidebar · ${esc(surfaceLabel)} : Cmd ? Help</span>
            </div>
          </div>
        </div>

        ${state.inspectorOpen ? renderInspector() : ""}
        ${renderPopover()}
      </div>
    `;
  }

  root.addEventListener("input", (event) => {
    const input = event.target as HTMLInputElement | null;
    if (input?.matches("[data-proto-filter]")) {
      filterQuery = input.value;
      const caret = input.selectionStart ?? filterQuery.length;
      render();
      const nextInput = root.querySelector<HTMLInputElement>("[data-proto-filter]");
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(caret, caret);
      }
    }
  });

  root.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    const value = target.dataset.value ?? "";

    switch (action) {
      case "set-surface":
        state.surface = value as ProtoSurface;
        state.activePopover = "none";
        render();
        break;
      case "toggle-sidebar":
        sidebarOpen = !sidebarOpen;
        render();
        break;
      case "toggle-inspector":
        state.inspectorOpen = !state.inspectorOpen;
        render();
        break;
      case "toggle-terminal":
        state.terminalOpen = !state.terminalOpen;
        state.activePopover = "none";
        render();
        break;
      case "toggle-approval-mode":
        approvalMode = approvalMode === "Auto-approve" ? "On request" : "Auto-approve";
        render();
        break;
      case "toggle-tools":
        if (expandedTools.has(value)) expandedTools.delete(value);
        else expandedTools.add(value);
        render();
        break;
      case "select-session":
        selectSession(value);
        render();
        break;
      case "select-thread":
        state.surface = "sessions";
        state.activeThreadId = value;
        state.activePopover = "none";
        render();
        break;
      case "select-workspace": {
        state.workspaceId = value;
        state.surface = "sessions";
        const first = state.sessions.find((s) => s.workspaceId === value);
        if (first) {
          state.activeSessionId = first.id;
          state.activeThreadId = first.threads[0].id;
        }
        state.activePopover = "none";
        render();
        break;
      }
      case "toggle-popover":
        state.activePopover =
          state.activePopover === value
            ? "none"
            : (value as ProtoState["activePopover"]);
        render();
        break;
      case "select-provider":
        state.selectedProviderId = value;
        state.activePopover = "none";
        render();
        break;
      case "select-effort":
        state.selectedEffort = value as ProtoState["selectedEffort"];
        state.activePopover = "none";
        render();
        break;
      case "quick-prompt":
        sendPrompt(value);
        break;
      case "clear-anchor":
        state.attachedAnchor = null;
        render();
        break;
      case "resolve-approval": {
        const id = target.dataset.id;
        const ses = activeSession();
        const thr = activeThread();
        const msg = thr.messages.find((m) => m.approval?.id === id);
        if (msg?.approval) {
          msg.approval.status = value === "approved" ? "approved" : "denied";
          thr.status = "idle";
          ses.unread = false;
          thr.messages.push({
            id: `res-${Date.now()}`,
            role: "agent",
            text:
              value === "approved"
                ? "Command approved and completed (exit 0). `deploy/rate-limit.env` validated cleanly and write lock released."
                : "Command skipped as requested. Write lock released without running deploy validation.",
          });
          ses.checkouts.forEach((c) => {
            c.lockedBy = undefined;
          });
        }
        render();
        scrollChatToBottom();
        break;
      }
      case "answer-question": {
        const id = target.dataset.id;
        const ses = activeSession();
        const thr = activeThread();
        const msg = thr.messages.find((m) => m.approval?.id === id);
        if (msg?.approval) {
          msg.approval.status = "answered";
          msg.approval.answer = value;
          thr.status = "idle";
          ses.unread = false;
          thr.messages.push({
            id: `ans-${Date.now()}`,
            role: "agent",
            text: `Got it — configuring unauthenticated requests with “${value}”. Ready to apply the change to \`api/src/routes.rs\`.`,
          });
        }
        render();
        scrollChatToBottom();
        break;
      }
      case "card-jump": {
        if (value.startsWith("thread:")) {
          state.activeThreadId = value.slice(7);
          state.surface = "sessions";
        } else if (value.startsWith("editor:")) {
          state.activeEditorFile = value.slice(7);
          state.editorMode = "diff";
          state.surface = "editor";
        } else if (value.startsWith("address:")) {
          state.activeThreadId = "thr-main";
          state.surface = "sessions";
          state.attachedAnchor = `Review finding: ${value.slice(8)}`;
        } else if (value.startsWith("artifact:")) {
          state.activeArtifactId = value.slice(9);
          state.surface = "artifacts";
        } else if (value.startsWith("pr:")) {
          state.activePrId = value.slice(3);
          state.surface = "prs";
        } else if (value.startsWith("wiki:")) {
          state.activeWikiSlug = value.slice(5);
          state.surface = "wiki";
        } else if (value === "terminal:open") {
          state.terminalOpen = true;
        }
        render();
        break;
      }
      case "open-task":
        state.activeTaskId = value;
        state.surface = "tasks";
        render();
        break;
      case "toggle-check": {
        const task = state.tasks.find((t) => t.id === target.dataset.id);
        const idx = Number(target.dataset.index);
        if (task && task.checklist[idx]) {
          task.checklist[idx].done = !task.checklist[idx].done;
          task.status = task.checklist.every((c) => c.done) ? "done" : "in_progress";
        }
        render();
        break;
      }
      case "new-task": {
        const nextNum = state.tasks.length + 1;
        const id = `tsk-${Date.now()}`;
        state.tasks.unshift({
          id,
          workspaceId: state.workspaceId,
          number: nextNum,
          title: `New workspace task #${nextNum}`,
          status: "todo",
          description: "Created interactively in the scripted Devcroft prototype. Click Start to launch a linked session.",
          checklist: [
            { text: "Review affected repositories", done: false },
            { text: "Verify changes and open PR", done: false },
          ],
        });
        state.activeTaskId = id;
        state.surface = "tasks";
        render();
        break;
      }
      case "new-session":
      case "new-session-from-task": {
        const task =
          action === "new-session-from-task"
            ? state.tasks.find((t) => t.id === value)
            : undefined;
        const id = `ses-${Date.now()}`;
        const thrId = `thr-${Date.now()}`;
        const title = task ? task.title : "New scripted session";
        state.sessions.unshift({
          id,
          workspaceId: state.workspaceId,
          title,
          taskNumber: task?.number,
          updated: "Just now",
          checkouts: [],
          threads: [
            {
              id: thrId,
              kind: "main",
              label: "Main",
              providerId: state.selectedProviderId,
              model: activeProvider().model,
              effort: state.selectedEffort,
              status: "idle",
              messages: [
                {
                  id: `sys-${Date.now()}`,
                  role: "system",
                  text: task
                    ? `Implement task #${task.number}. Verify the changes. Create a PR once finished.`
                    : "Fresh session started. Type a prompt below to run the scripted provider.",
                },
              ],
            },
          ],
        });
        if (task) task.linkedSessionId = id;
        selectSession(id, thrId);
        render();
        break;
      }
      case "open-artifact": {
        const art = state.artifacts.find((a) => a.id === value);
        if (art) {
          state.activeArtifactId = art.id;
          state.activeArtifactRev = art.latestRev;
          state.surface = "artifacts";
        }
        render();
        break;
      }
      case "select-rev":
        state.activeArtifactRev = Number(value);
        render();
        break;
      case "attach-anchor":
        state.attachedAnchor = value;
        selectSession("ses-rate-limit", "thr-main");
        render();
        break;
      case "bucket-req":
        if (state.bucketTokens > 0) {
          state.bucketTokens -= 1;
          state.bucketLog.push(`200 OK · GET /v1/events · ${state.bucketTokens} tokens left`);
        } else {
          state.bucketLog.push("429 Too Many Requests · Retry-After: 2s");
        }
        render();
        break;
      case "bucket-burst": {
        let allowed = 0;
        let throttled = 0;
        for (let i = 0; i < 3; i++) {
          if (state.bucketTokens > 0) {
            state.bucketTokens -= 1;
            allowed += 1;
          } else {
            throttled += 1;
          }
        }
        state.bucketLog.push(`Burst 3× → ${allowed} allowed, ${throttled} throttled (429)`);
        render();
        break;
      }
      case "bucket-health":
        state.bucketLog.push(`200 OK · GET /healthz bypassed bucket (${state.bucketTokens} tokens untouched)`);
        render();
        break;
      case "bucket-refill":
        state.bucketTokens = 5;
        state.bucketLog.push("Refilled bucket to 5 / 5 tokens");
        render();
        break;
      case "open-pr":
        state.activePrId = value;
        state.surface = "prs";
        state.activePopover = "none";
        render();
        break;
      case "toggle-watch": {
        const pr = state.prs.find((p) => p.id === value);
        if (pr) pr.watched = !pr.watched;
        render();
        break;
      }
      case "pr-draft": {
        const pr = state.prs.find((p) => p.id === state.activePrId);
        if (pr) pr.draft.status = value as typeof pr.draft.status;
        render();
        break;
      }
      case "open-repo-diff": {
        const match = Object.keys(EDITOR_FILES).find((k) => k.startsWith(`${value}/`));
        if (match) state.activeEditorFile = match;
        state.editorMode = "diff";
        state.surface = "editor";
        render();
        break;
      }
      case "select-file":
        state.activeEditorFile = value;
        render();
        break;
      case "editor-mode":
        state.editorMode = value as "editor" | "diff";
        render();
        break;
      case "open-wiki":
        state.activeWikiSlug = value;
        state.surface = "wiki";
        render();
        break;
      case "wiki-view":
        state.wikiView = value as "rich" | "raw";
        render();
        break;
      case "undo-wiki": {
        const entry = state.wiki.find((w) => w.slug === value);
        if (entry && entry.history.length > 1) entry.history.shift();
        render();
        break;
      }
      case "select-general":
        state.activeGeneralId = value;
        render();
        break;
      case "term-preset":
        runTerminalCommand(value);
        break;
    }
  });

  root.addEventListener("submit", (event) => {
    const form = event.target as HTMLFormElement | null;
    if (!form) return;
    event.preventDefault();
    if (form.matches("[data-proto-composer]")) {
      const input = form.querySelector<HTMLInputElement>('input[name="prompt"]');
      if (input) {
        sendPrompt(input.value);
        input.value = "";
      }
    } else if (form.matches("[data-proto-term-form]")) {
      const input = form.querySelector<HTMLInputElement>('input[name="cmd"]');
      if (input) {
        runTerminalCommand(input.value);
        input.value = "";
      }
    }
  });

  document.querySelectorAll<HTMLButtonElement>("[data-proto-try]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.protoTry;
      if (mode === "approval") {
        selectSession("ses-approval", "thr-approve");
      } else if (mode === "review") {
        selectSession("ses-rate-limit", "thr-review");
      } else if (mode === "artifact") {
        state.workspaceId = "cluster-platform";
        state.surface = "artifacts";
        state.activeArtifactId = "art-plan";
        state.activeArtifactRev = 2;
      } else if (mode === "terminal") {
        state.terminalOpen = !state.terminalOpen;
      }
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-proto-reset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.clearTimeout(streamTimer);
      filterQuery = "";
      sidebarOpen = true;
      expandedTools.clear();
      state = createInitialProtoState();
      render();
    });
  });

  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "/") {
      event.preventDefault();
      state.terminalOpen = !state.terminalOpen;
      render();
    }
  });

  render();

  return {
    jumpToSurface(surface: ProtoSurface) {
      state.surface = surface;
      state.activePopover = "none";
      render();
    },
    toggleTerminal() {
      state.terminalOpen = !state.terminalOpen;
      render();
    },
  };
}
