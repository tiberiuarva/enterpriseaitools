// Link-preview cards: every page gets its own 1200x630 PNG at a path derived
// from its canonical route, rendered after `next build` from the page's own
// headline and description (scripts/generate-social-images.mjs). Kept free of
// `@/` imports so that script can load it with --experimental-strip-types.

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** Root-relative card path for a normalized route ("/" or "/a/b/"). */
export function socialImagePath(route: string): string {
  const slug = route.replace(/^\/+|\/+$/g, "");
  return `/og/${slug || "home"}.png`;
}

const CATEGORY_HUBS = new Set([
  "platforms",
  "agents",
  "orchestration",
  "gateways",
  "observability",
  "control-planes",
  "agent-identity",
  "governance",
  "assistants",
  "always-on-agents",
]);

const LAYERS = new Set(["build", "control-plane", "use"]);

const ABOUT = new Set(["about", "methodology", "impartiality", "inclusion-criteria", "privacy"]);

/** Short section label shown above the headline. */
export function socialCardEyebrow(route: string): string {
  const parts = route.split("/").filter(Boolean);
  const [first, second, third] = parts;

  if (!first) return "Enterprise AI landscape";
  if (first === "stacks") return second ? "Vendor stack" : "Vendor stacks";
  if (first === "tools") {
    if (second === "compare") return third ? "Head to head" : "Comparisons";
    return second ? "Tool profile" : "Tool catalog";
  }
  if (CATEGORY_HUBS.has(first)) return "Category";
  if (LAYERS.has(first)) return "Stack layer";
  if (ABOUT.has(first)) return "How this site works";
  if (first === "updates") return "Weekly updates";
  if (first === "eu-ai-act") return "Regulation";
  if (first === "data") return "Open data";
  if (first === "evaluate" || first === "start") return "Guide";
  return "enterpriseai.tools";
}

/** Cut text at a word boundary so it never overflows the card. */
export function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,;:.&-]+$/, "")}…`;
}

/** Headline size that keeps long titles (comparisons) within three lines. */
export function socialTitleSize(title: string): number {
  if (title.length <= 28) return 76;
  if (title.length <= 48) return 64;
  if (title.length <= 72) return 54;
  return 46;
}

/**
 * The card renderer (Satori) widens ordinary spaces after long words. A
 * no-break space renders at its true width, and the zero-width space after
 * it keeps a line-break opportunity, so text stays evenly spaced and wraps.
 */
export function evenSpaces(text: string): string {
  return text.replace(/ +/g, "\u00a0\u200b");
}

/** Host and route shown in the card footer, cut to one line. */
export function socialCardUrl(host: string, route: string, max = 52): string {
  const full = `${host}${route === "/" ? "" : route.replace(/\/$/, "")}`;
  return full.length <= max ? full : `${full.slice(0, max - 1)}…`;
}
