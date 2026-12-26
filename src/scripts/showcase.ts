import { mountDevcroftPrototype } from "./prototype";
import type { ProtoSurface } from "../data/prototypeSeed";

type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "devcroft.site.theme";

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme: Theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-theme-set]")
    .forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeSet === theme));
    });
}

applyTheme(currentTheme(), false);

document
  .querySelectorAll<HTMLButtonElement>("[data-theme-set]")
  .forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.dataset.themeSet === "dark" ? "dark" : "light";
      applyTheme(next, true);
    });
  });

// Mount the interactive Devcroft hero prototype
const protoRoot = document.querySelector<HTMLElement>("[data-devcroft-proto]");
const protoController = protoRoot ? mountDevcroftPrototype(protoRoot) : null;

// Respect prefers-reduced-motion for any real story videos
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll<HTMLVideoElement>(".real-media-asset").forEach((video) => {
    video.removeAttribute("autoplay");
    video.pause();
    video.controls = true;
  });
}

// Enlarge lightbox dialogs for real story screenshots/GIFs
document
  .querySelectorAll<HTMLButtonElement>("[data-screenshot]")
  .forEach((button) => {
    const dialog = document.getElementById(
      `screenshot-${button.dataset.screenshot}`,
    ) as HTMLDialogElement | null;
    button.addEventListener("click", () => dialog?.showModal());
    dialog?.addEventListener("close", () =>
      button.focus({ preventScroll: true }),
    );
    dialog?.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        dialog.close();
      }
    });
  });

// Interactive ⌘K Command Palette
const palette = document.getElementById(
  "site-command-palette",
) as HTMLDialogElement | null;

if (palette) {
  const dialog = palette;
  const input = dialog.querySelector<HTMLInputElement>("[data-palette-input]");
  const empty = dialog.querySelector<HTMLElement>("[data-palette-empty]");
  const items = Array.from(
    dialog.querySelectorAll<HTMLButtonElement>("[data-palette-action]"),
  );
  let lastTrigger: HTMLElement | null = null;
  let highlightedIndex = 0;

  function visibleItems() {
    return items.filter((item) => !item.hidden);
  }

  function updateHighlight(nextIndex: number) {
    const visible = visibleItems();
    items.forEach((item) => item.removeAttribute("aria-selected"));
    if (visible.length === 0) {
      highlightedIndex = 0;
      return;
    }
    highlightedIndex = (nextIndex + visible.length) % visible.length;
    const current = visible[highlightedIndex];
    current.setAttribute("aria-selected", "true");
    current.scrollIntoView({ block: "nearest" });
  }

  function filterItems(query: string) {
    const needle = query.trim().toLowerCase();
    let matches = 0;
    items.forEach((item) => {
      const hay = (item.textContent ?? "").toLowerCase();
      const show = !needle || hay.includes(needle);
      item.hidden = !show;
      if (show) matches += 1;
    });
    if (empty) empty.hidden = matches > 0;
    updateHighlight(0);
  }

  function openPalette(trigger?: HTMLElement | null) {
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    if (input) input.value = "";
    filterItems("");
    if (!dialog.open) dialog.showModal();
    input?.focus();
  }

  function runAction(action: string) {
    dialog.close();
    if (action === "toggle-theme") {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
      return;
    }
    if (action === "proto:terminal") {
      protoController?.toggleTerminal();
      document
        .getElementById("prototype")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (action.startsWith("proto:")) {
      const surface = action.slice("proto:".length) as ProtoSurface;
      protoController?.jumpToSurface(surface);
      document
        .getElementById("prototype")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (action.startsWith("jump:")) {
      const selector = action.slice("jump:".length);
      document
        .querySelector(selector)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  document.addEventListener("click", (event) => {
    const trigger = (event.target as HTMLElement | null)?.closest<HTMLElement>(
      "[data-open-palette]",
    );
    if (trigger) openPalette(trigger);
  });

  items.forEach((item) => {
    item.addEventListener("click", () => {
      const action = item.dataset.paletteAction;
      if (action) runAction(action);
    });
    item.addEventListener("pointermove", () => {
      const visible = visibleItems();
      const idx = visible.indexOf(item);
      if (idx >= 0 && idx !== highlightedIndex) updateHighlight(idx);
    });
  });

  input?.addEventListener("input", () => filterItems(input.value));

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      updateHighlight(highlightedIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      updateHighlight(highlightedIndex - 1);
    } else if (event.key === "Enter") {
      const visible = visibleItems();
      const target = visible[highlightedIndex];
      if (target?.dataset.paletteAction) {
        event.preventDefault();
        runAction(target.dataset.paletteAction);
      }
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    lastTrigger?.focus({ preventScroll: true });
  });

  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else openPalette();
    }
  });
}
