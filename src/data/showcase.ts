export const steps = [
  {
    image: "task",
    title: "Start with a task",
    short: "Task",
    description:
      "The API needs per-account limits. The web client needs to know when to retry. Keep both requirements in one task and start a session from it.",
    caption: "Task #1 · Add per-account rate limiting",
    alt: "Task with a linked session, two plan artifacts, a pull request, and a completed subtask.",
    offset: -8,
    mobileOffset: -7,
  },
  {
    image: "delegation",
    title: "Delegate across repos",
    short: "Agents",
    description:
      "Let one agent work on the API while another updates the web client. Follow both threads and ask for an independent review of the changes.",
    caption: "Session · Update web client backoff",
    alt: "Session timeline with a completed web client update and an independent review of the API and web repositories.",
    offset: -13,
    mobileOffset: -12,
  },
  {
    image: "plan",
    title: "Check the rollout plan",
    short: "Plan",
    description:
      "Read the rollout plan beside the conversation. Check what changed in version two and ask how to verify the new limits.",
    caption: "Artifact · Rate Limiter Rollout Plan, v2",
    alt: "Version two of the rollout plan with goals, release phases and verification steps.",
    offset: -17,
    mobileOffset: -13,
  },
  {
    image: "review",
    title: "Review the pull request",
    short: "Review",
    description:
      "Should health checks count toward the limit? Inspect the diff, ask the review agent, and decide which comments to post to GitHub.",
    caption: "PR #42 · Keep health checks out of the rate limiter",
    alt: "Pull request review showing a Rust diff, an unresolved comment, a queued draft, and the review assistant.",
    offset: -32,
    mobileOffset: -7,
  },
];
