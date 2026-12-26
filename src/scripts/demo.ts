// All activity is simulated in memory. Only fixed demo copy is rendered as HTML.
// The search field filters the sample list and never becomes part of the markup.
const win = document.querySelector<HTMLElement>("#demo")!;
const q = (selector: string) => win.querySelector<HTMLElement>(selector)!;
const search = win.querySelector("input")!;
const icon = (name: string) =>
  `<svg class="di" aria-hidden="true" viewBox="0 0 24 24"><use href="/images/demo.svg#di-${name}"/></svg>`;
const logo = (name: string) =>
  `<span class="agent-logo" aria-hidden="true">${name === "review" ? icon("shield") : `<img src="/images/${name}.svg" alt=""/>`}</span>`;
// Only the four transient phases advance automatically. All decisions wait for a click.
enum Phase {
  Ready,
  Running,
  ApiDone,
  AgentsDone,
  Reviewing,
  Finding,
  Testing,
  Passed,
}
const transitions: Partial<
  Record<Phase, { delay: number; next: Phase; skip: Phase }>
> = {
  [Phase.Running]: { delay: 1550, next: Phase.ApiDone, skip: Phase.AgentsDone },
  [Phase.ApiDone]: {
    delay: 1150,
    next: Phase.AgentsDone,
    skip: Phase.AgentsDone,
  },
  [Phase.Reviewing]: { delay: 1900, next: Phase.Finding, skip: Phase.Finding },
  [Phase.Testing]: { delay: 1600, next: Phase.Passed, skip: Phase.Passed },
};
let phase: Phase = Phase.Ready;
let view = "main";
let terminal = false;
let filter = "";
let lastPanel = "";
let editRepo = "api";
let timer: number | undefined;
const narrow = matchMedia("(max-width:700px)"),
  medium = matchMedia("(max-width:920px)"),
  reduced = matchMedia("(prefers-reduced-motion:reduce)");
const tabs = [
  ["main", "Sessions"],
  ["task", "Tasks"],
  ["pr", "PRs"],
  ["plan", "Artifacts"],
  ["editor", "Editor"],
];
const label = [
  "Ready to run",
  "Running in parallel",
  "API complete",
  "2 changes ready",
  "Reviewing changes",
  "1 issue found",
  "Running tests",
  "All checks passed",
];
const title = "Add per-account rate limiting";
const busy = () => Boolean(transitions[phase]);
const done = (i: number) => phase >= (i ? Phase.AgentsDone : Phase.ApiDone);
const button = (id: string, text: string, cls = "", attr = "") =>
  `<button type="button" class="${cls}" data-do="${id}" ${attr}>${text}</button>`;

const jobStatus = (n: string) =>
  n === "run"
    ? '<span class="status blue"><i class="spin"></i>Running</span>'
    : n === "done"
      ? '<span class="status green">' + icon("check") + "Done</span>"
      : '<span class="status muted">Ready</span>';
const names = ["Implement the rate limiter", "Handle web client retries"],
  files = ["src/limiter.rs", "src/api.ts"],
  repos = ["api", "web"],
  providers = ["Codex", "Claude"];
function job(i: number) {
  const progress =
    phase === Phase.Running || (!done(i) && phase === Phase.ApiDone);
  const detail = done(i)
    ? `Updated ${files[i]}`
    : progress
      ? i
        ? "Reading Retry-After…"
        : "Adding token buckets…"
      : `${repos[i]}/${files[i]}`;
  const bar = progress
    ? `<span class="progress ${i ? "slow" : ""}" style="--offset:${phase === Phase.ApiDone ? "-1.55s" : "0s"}"></span>`
    : "";
  return button(
    repos[i],
    `${logo(providers[i].toLowerCase())}
 <span class="job-details"><b>${names[i]}</b><small>${providers[i]} · ${detail}</small>${bar}</span>
 ${jobStatus(done(i) ? "done" : phase ? "run" : "ready")}
 <span class="muted">${icon("chevron-right")}</span>`,
    "job",
  );
}
const item = (id: string, mark: string, text: string, sub = "", tag = "") =>
  button(
    id,
    `${mark}<span class="job-details">${text}${sub ? `<small>${sub}</small>` : ""}</span>${tag}`,
    view === id ? "item sel" : "item",
  );
const collapsed = new Set<string>();
function group(name: string, inner: string) {
  const open = !collapsed.has(name);
  const trigger = button(
    "group" + name,
    icon(open ? "chevron" : "chevron-right") + name,
    "group-title",
    `aria-expanded="${open}"`,
  );
  return `<div class="group">${trigger}<div ${open ? "" : "hidden"}>${inner}</div></div>`;
}
const heading = (title: string, sub: string) =>
  `<h3 class="heading">${title}</h3><div class="sub">${sub}</div>`;
function author(i: number, sub: string) {
  const name = i === 2 ? "Independent review" : providers[i];
  return `<div class="author">${logo(i === 2 ? "review" : name.toLowerCase())}${name}<small>${sub}</small></div>`;
}
const note = (good: boolean, title: string, body: string) => `
 <div class="notice ${good ? "good" : ""}"><strong class="${good ? "green" : "gold"}">
 ${icon(good ? "check-circle" : "alert")}${title}</strong>${body}</div>`;
const back = () => button("main", "← Back to session", "back-link");
function summary() {
  switch (phase) {
    case Phase.Reviewing:
      return '<div class="inline-row blue"><i class="spin"></i>Checking both repositories for edge cases…</div>';
    case Phase.Finding:
      return note(
        false,
        "Health checks could be throttled",
        "A burst of requests could block /healthz and make a healthy server look unavailable.",
      );
    case Phase.Testing:
      return '<div class="inline-row blue"><i class="spin"></i>Updating routes and running tests…</div>';
    case Phase.Passed:
      return note(
        true,
        "Health checks are exempt",
        "Added a regression test for /healthz. All 12 tests passed.",
      );
    default:
      return "";
  }
}
const changes = (i: number) =>
  i === 0
    ? [
        "  let key = account.id();",
        "- limit.check(request.ip())",
        "+ let bucket = limits.for_account(key);",
        "+ bucket.check_with_retry_after()",
      ]
    : [
        "  const res = await send(req);",
        "+ if (res.status === 429 && canRetry(req)) {",
        "+   await wait(retryAfter(res.headers));",
        "+   return retry(req);",
        "+ }",
        "  return res;",
      ];
const routeDiff = [
  "  fn is_exempt(path: &str) -> bool {",
  '-   path == "/metrics"',
  '+   matches!(path, "/healthz" | "/readyz" | "/metrics")',
  "  }",
];
function code(file: string, lines: string[]) {
  return (
    '<div class="diff"><div class="filename">' +
    icon("file-code") +
    file +
    "</div><pre>" +
    lines
      .map(
        (l) =>
          '<span class="' +
          (l[0] === "+" ? "added" : l[0] === "-" ? "removed" : "") +
          '">' +
          l.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
          "</span>",
      )
      .join("") +
    "</pre></div>"
  );
}
function main() {
  const message = [
    "I’ll split this across two repositories. Both agents can work in parallel.",
    "Working on the API and web client in parallel.",
    "The API now returns Retry-After. Claude is finishing the retry logic.",
    "Both changes are ready. An independent review can check how they work together.",
    "Reviewing the API and web changes together.",
    "The reviewer found an edge case in the API.",
    "I’m updating the exemption list and checking the result.",
    "Both changes are ready for your review.",
  ][phase];
  return (
    heading(
      title,
      button("task", "#1") + icon("branch") + "devcroft/rate-limits",
    ) +
    (phase < Phase.Reviewing
      ? '<div class="prompt">Limit requests per account in the API. Have the web client retry when the limit resets.</div>'
      : "") +
    author(0, "Main thread") +
    '<p class="reply">' +
    message +
    "</p>" +
    job(0) +
    job(1) +
    summary()
  );
}
function detail(i: number) {
  return (
    back() +
    heading(
      names[i],
      icon("folder") +
        repos[i] +
        " · " +
        (i ? "Delegated thread" : "Main thread"),
    ) +
    author(i, done(i) ? "Completed" : phase ? "Working" : "Ready") +
    '<div class="prose">' +
    (done(i)
      ? (i
          ? "The client now reads Retry-After on a 429 response and retries safe requests with a bounded delay."
          : "Each account now gets its own token bucket. Throttled requests include a Retry-After header.") +
        code(repos[i] + "/" + files[i], changes(i))
      : phase
        ? '<div class="inline-row blue"><i class="spin"></i>' +
          (i
            ? "Updating the retry policy in src/api.ts…"
            : "Adding a token bucket per account…") +
          "</div>"
        : "<p>" +
          (i
            ? "Read the server’s Retry-After header. Retry safe requests only, with a maximum of three attempts."
            : "Apply the limit to each account separately. Return HTTP 429 and include the number of seconds until the next retry.") +
          "</p>" +
          button(
            "plan",
            icon("file") + " Read the rollout plan",
            "secondary",
          )) +
    "</div>"
  );
}
function review(pr: boolean) {
  return (
    back() +
    heading(
      pr ? "Keep health checks out of the rate limiter" : "Independent review",
      pr
        ? "#42 · api · " +
            (phase === Phase.Passed
              ? "Ready for review"
              : phase >= Phase.Finding
                ? "Draft"
                : "Planned")
        : "api + web · " +
            (phase >= Phase.Finding
              ? "Review complete"
              : phase === Phase.Reviewing
                ? "Reviewing"
                : "Waiting for changes"),
    ) +
    (phase < Phase.Reviewing
      ? '<p class="reply">Run both agents and request a review to check the API and web changes before opening the pull request.</p>' +
        job(0) +
        job(1)
      : (pr ? author(2, "API and web client") : "") +
        summary() +
        (phase >= Phase.Finding
          ? code(
              "api/src/routes.rs · " +
                (phase === Phase.Passed ? "Applied" : "Proposed fix"),
              routeDiff,
            )
          : ""))
  );
}
function content() {
  if (view === "main") return main();
  if (view === "api" || view === "web") return detail(view === "api" ? 0 : 1);
  if (view === "pr" || view === "review") return review(view === "pr");
  if (view === "task")
    return (
      back() +
      heading(
        title,
        "#1 · " +
          (phase === Phase.Passed
            ? "Ready for review"
            : phase
              ? "In progress"
              : "To do"),
      ) +
      '<p class="reply">Limit requests per account, handle retries in the web client, and keep health checks available.</p>' +
      job(0) +
      job(1) +
      item(
        "review",
        icon("shield"),
        "Independent review",
        phase >= Phase.Finding ? "Complete" : "Check both repositories",
      ) +
      item("plan", icon("file"), "Rate Limiter Rollout Plan", "Markdown · v2")
    );
  if (view === "plan")
    return (
      back() +
      heading(
        "Rate Limiter Rollout Plan",
        icon("file") + "Markdown · v2 · Linked to task #1",
      ) +
      '<div class="prose"><h4>Goal</h4><p>Keep a burst of traffic from one account from affecting other customers.</p><h4>Rollout</h4><ul><li>Measure requests per account in shadow mode.</li><li>Enforce the limit and send Retry-After with HTTP 429.</li><li>Retry safe requests in the web client with jitter.</li></ul><h4>Verification</h4><p>Check bucket refill, retry timing, and health probe availability under load.</p></div>'
    );
  if (view === "editor") {
    const i = editRepo === "web" ? 1 : 0;
    return (
      back() +
      heading(
        "Changes",
        icon("branch") + "devcroft/rate-limits · Sample diff",
      ) +
      ["api", "web"]
        .map((r, j) =>
          button(
            "file" + j,
            r + "/" + files[j],
            i === j ? "secondary" : "text-button",
          ),
        )
        .join(" ") +
      (done(i)
        ? code(files[i], changes(i)) +
          (phase === Phase.Passed && !i ? code("src/routes.rs", routeDiff) : "")
        : '<p class="reply" style="margin-top:22px">' +
          (phase
            ? "The agent is working on this file."
            : "Start the agents to see the changes here.") +
          "</p>")
    );
  }
  if (view === "inbox")
    return (
      back() +
      heading("Inbox", "cluster-platform · Work") +
      item(
        phase >= Phase.Finding ? "review" : "main",
        icon("inbox"),
        label[phase],
        title,
      ) +
      item(
        "tests",
        icon("check-circle"),
        "Tests passed",
        "Web client · Earlier today",
      ) +
      item(
        "architecture",
        icon("file"),
        "Architecture notes ready",
        "Yesterday",
      )
    );
  if (view === "tests")
    return (
      back() +
      heading("Fix flaky CI tests", "web · Completed") +
      author(1, "Web client") +
      '<p class="reply">The retry test was waiting on a real timer. I switched it to a fake clock and ran the suite three times.</p>' +
      note(true, "All checks passed", "48 tests passed on each run.")
    );
  return (
    back() +
    heading("Architecture exploration", "cluster-platform · Completed") +
    author(0, "Main thread") +
    '<p class="reply">Requests go from the web client to the Rust API. Each account has a separate request budget. The infrastructure repository holds deployment settings and health probes.</p>' +
    button("plan", icon("file") + " Read the rollout plan", "secondary")
  );
}
function sessions() {
  const rows = [
    ["main", title, label[phase]],
    ["tests", "Fix flaky CI tests", "Completed"],
    ["architecture", "Architecture exploration", "Completed"],
  ];
  const current = ["tests", "architecture"].includes(view) ? view : "main";
  const color =
    phase === Phase.Finding
      ? "gold"
      : phase === Phase.Passed
        ? "green"
        : "blue";
  q(".sessions").innerHTML =
    rows
      .map(([id, name, sub], i) => {
        if (!name.toLowerCase().includes(filter.toLowerCase())) return "";
        const category =
          !filter && i < 2
            ? `<div class="category">${i ? "Recent" : "Today"}</div>`
            : "";
        const marker = i ? "" : busy() ? "◌ " : "● ";
        return (
          category +
          button(
            id,
            `${name}<small class="${i ? "muted" : color}">${marker}${sub}</small>`,
            "sess",
            `aria-pressed="${current === id}"`,
          )
        );
      })
      .join("") ||
    '<p class="muted" style="padding:12px">No matching sessions</p>';
}
function sidebar() {
  const thread = (i: number) =>
    item(
      repos[i],
      logo(providers[i].toLowerCase()),
      i ? "Web client retries" : "API rate limiter",
      providers[i] + " · " + repos[i],
      done(i)
        ? '<span class="green">' + icon("check") + "</span>"
        : phase
          ? '<i class="spin"></i>'
          : "",
    );
  const repo = (i: number) =>
    item(
      "file" + i,
      icon("folder"),
      repos[i],
      "",
      done(i)
        ? '<span class="green diff-count">+' +
            (i ? "12" : phase === Phase.Passed ? "26" : "24") +
            '</span><span class="diff-count" style="color:#ff9d9d">−' +
            (i ? "1" : phase === Phase.Passed ? "4" : "3") +
            "</span>"
        : "",
    );
  return (
    group(
      "Threads",
      thread(0) +
        thread(1) +
        item(
          "review",
          icon("shield"),
          "Independent review",
          phase >= Phase.Passed
            ? "Resolved"
            : phase >= Phase.Finding
              ? "1 finding"
              : phase === Phase.Reviewing
                ? "Reviewing…"
                : "Waiting",
        ),
    ) +
    group("Repositories", repo(0) + repo(1)) +
    group(
      "Pull requests",
      item(
        "pr",
        icon("branch"),
        "#42 · Health checks",
        phase === Phase.Passed
          ? "Ready for review"
          : phase >= Phase.Finding
            ? "Draft"
            : "Planned",
      ),
    ) +
    group(
      "Artifacts",
      item("plan", icon("file"), "Rate Limiter Rollout Plan", "Markdown · v2"),
    ) +
    group("Tasks", item("task", icon("circle"), "#1 · Rate limiting"))
  );
}
function actions() {
  if (["architecture", "tests"].includes(view))
    return button("main", "Return to demo " + icon("right"), "primary");
  const copy = [
    "Two agents ready",
    "Working in parallel",
    "Finishing the web client",
    "Both agents finished",
    "Independent review",
    "1 finding",
    "Verifying the fix",
    "12 tests passed",
  ][phase];
  const action = nextAction();
  return `<span class="action-label">${busy() ? '<i class="spin"></i> ' : ""}${copy}</span>${action}`;
}
function nextAction() {
  switch (phase) {
    case Phase.Ready:
      return button("run", icon("play") + " Run both agents", "primary");
    case Phase.AgentsDone:
      return button("audit", icon("shield") + " Run review", "primary");
    case Phase.Finding:
      return view === "review" || view === "pr"
        ? button("fix", icon("check") + " Apply fix & test", "primary")
        : button("review", "Inspect finding " + icon("right"), "primary");
    case Phase.Passed:
      return view === "pr"
        ? button("reset", icon("refresh") + " Run again", "primary")
        : button("pr", "View PR #42 " + icon("right"), "primary");
    default:
      return button("skip", "Skip ahead " + icon("right"), "secondary");
  }
}
function render() {
  const old = document.activeElement as HTMLElement | null,
    focus = old?.dataset?.do,
    isAction = old?.closest(".actions"),
    stage = q(".stage"),
    prev = stage.scrollTop;
  const panel = tabs.some(([id]) => id === view) ? view : "main";
  q(".segment").innerHTML = tabs
    .map(([id, text]) => button(id, text, "", `aria-pressed="${id === panel}"`))
    .join("");
  sessions();
  q(".links").innerHTML = sidebar();
  stage.innerHTML = '<div class="content">' + content() + "</div>";
  stage.scrollTop = lastPanel === view ? prev : 0;
  lastPanel = view;
  q(".actions").innerHTML = actions();
  q(".terminal").hidden = !terminal;
  q(".terminal").innerHTML =
    '<div class="inline-row">Terminal · api <span class="end">' +
    button("shell", icon("close"), "ic", 'aria-label="Close terminal"') +
    '</span></div><pre><span class="green">➜</span> git status --short\n' +
    (phase >= Phase.ApiDone ? " M src/limiter.rs" : "") +
    (phase === Phase.Passed
      ? '\n M src/routes.rs\n<span class="green">➜</span> cargo test\n12 passed · 0 failed'
      : "") +
    "</pre>";
  q('[data-do="shell"]').classList.toggle("on", terminal);
  q(".announcement").textContent =
    label[phase] + ". " + q(".heading").textContent;
  if (old && focus && !old.isConnected) {
    const target = isAction
      ? q(".actions button")
      : [
          ...win.querySelectorAll<HTMLElement>('[data-do="' + focus + '"]'),
        ].find((b) => b.offsetWidth && !b.closest("[inert]"));
    (target || stage).focus({ preventScroll: true });
  }
}
function closePanes() {
  win.classList.remove("drawerL", "drawerR");
  q(".left").inert = false;
  q(".right-panel").inert = false;
  q(".main-pane").inert = false;
}
function togglePane(side: "L" | "R") {
  if (side === "L" ? narrow.matches : medium.matches) {
    closePanes();
    win.classList.add("drawer" + side);
    q(".main-pane").inert = true;
    q(side === "L" ? ".right-panel" : ".left").inert = true;
    q(side === "L" ? "input" : ".right-panel button").focus({
      preventScroll: true,
    });
  } else win.classList.toggle("hide" + side);
}
function advance(next: Phase) {
  window.clearTimeout(timer);
  phase = next;
  render();
  const transition = transitions[phase];
  if (transition)
    timer = window.setTimeout(
      () => advance(transition.next),
      reduced.matches ? 110 : transition.delay,
    );
}
function fit() {
  if (
    win.getBoundingClientRect().bottom > innerHeight - 12 ||
    win.getBoundingClientRect().top < 0
  )
    document.getElementById("playground")!.scrollIntoView({ block: "center" });
}
function act(id: string) {
  if (id.startsWith("group")) {
    const t = id.slice(5);
    if (collapsed.has(t)) collapsed.delete(t);
    else collapsed.add(t);
    q(".links").innerHTML = sidebar();
    q('[data-do="' + id + '"]').focus({ preventScroll: true });
    return;
  }
  if (id === "left" || id === "right") {
    togglePane(id === "left" ? "L" : "R");
    return;
  }
  const drawer = win.classList.contains("drawerL")
    ? "left"
    : win.classList.contains("drawerR")
      ? "right"
      : "";
  closePanes();
  if (id === "dismiss") {
    if (drawer) q('[data-do="' + drawer + '"]').focus({ preventScroll: true });
    return;
  }
  if (id === "shell") {
    terminal = !terminal;
    render();
    return;
  }
  if (id === "reset") {
    collapsed.clear();
    view = "main";
    terminal = false;
    filter = "";
    search.value = "";
    editRepo = "api";
    win.classList.remove("hideL", "hideR");
    advance(Phase.Ready);
    return;
  }
  if (id === "skip") {
    const transition = transitions[phase];
    if (transition) advance(transition.skip);
    return;
  }
  if (id === "run" || id === "audit" || id === "fix") {
    view = id === "run" ? "main" : "review";
    terminal = false;
    advance(
      { run: Phase.Running, audit: Phase.Reviewing, fix: Phase.Testing }[id],
    );
    fit();
    return;
  }
  if (id === "file0" || id === "file1") {
    editRepo = id === "file0" ? "api" : "web";
    view = "editor";
  } else view = id;
  terminal = false;
  render();
  if (drawer) q(".stage").focus({ preventScroll: true });
}
win.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  const b = e.target.closest<HTMLElement>("[data-do]");
  if (b?.dataset.do) act(b.dataset.do);
});
win.addEventListener("keydown", (e) => {
  if (e.key === "Escape") act("dismiss");
  if (e.key === "/" && e.metaKey) {
    e.preventDefault();
    act("shell");
  }
});
search.oninput = () => {
  filter = search.value;
  sessions();
};
[narrow, medium].forEach((m) =>
  m.addEventListener("change", () => {
    closePanes();
    win.classList.remove("hideL", "hideR");
  }),
);
document.getElementById("trydemo")!.onclick = () => {
  if (phase === Phase.Ready) act("run");
  else
    act(
      phase >= Phase.Reviewing
        ? phase === Phase.Passed
          ? "pr"
          : "review"
        : "main",
    );
  document.getElementById("playground")!.scrollIntoView({ block: "center" });
  q(".actions button").focus({ preventScroll: true });
};
document.getElementById("restart-demo")!.onclick = () => act("reset");
render();

win.hidden = false;
document.querySelector<HTMLElement>(".demobar")!.hidden = false;
document.getElementById("trydemo")!.hidden = false;
