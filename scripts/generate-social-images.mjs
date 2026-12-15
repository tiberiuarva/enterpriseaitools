// Renders one link-preview card (Open Graph / X card) per exported page into
// out/og/, plus out/social-preview.png for pages that only inherit the layout
// default. Runs after `next build`: each card is drawn from the page's own
// headline (<h1>), meta description and any hero stats marked with
// data-og-value / data-og-label, so cards never drift from the page.
//
// Fails the build when a page points its og:image anywhere other than its own
// card, so no page can ship a blank or missing preview again.
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import { SOCIAL_IMAGE_SIZE, clampText, evenSpaces, socialCardEyebrow, socialCardUrl, socialImagePath, socialTitleSize } from "../lib/social-card.ts";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(repoRoot, "out");
const siteHost = "enterpriseai.tools";
// Error pages are not shared and keep the layout default (social-preview.png).
const SKIPPED_ROUTES = new Set(["/404/", "/_not-found/"]);

const color = {
  bg: "#0b0b0d",
  surface: "#1c1c1f",
  border: "#2a2a2d",
  accent: "#818cf8",
  accentStrong: "#a5b4fc",
  text: "#f5f5f7",
  secondary: "#a1a1a6",
  tertiary: "#6e6e73",
};

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function codePoint(match, value) {
  return Number.isInteger(value) && value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : match;
}

function decode(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => codePoint(match, Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (match, dec) => codePoint(match, Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

function plain(html) {
  return decode(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

// Attributes of one start tag, by name, whatever order React emitted them in.
function attributes(tag) {
  const found = new Map();
  for (const [, name, value] of tag.matchAll(/\s([a-z][a-z0-9:-]*)="([^"]*)"/gi)) found.set(name.toLowerCase(), decode(value));
  return found;
}

function meta(html, attr, key) {
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attrs = attributes(tag);
    if (attrs.get(attr) === key) return attrs.get("content");
  }
  return undefined;
}

function stats(html, route) {
  return [...html.matchAll(/<[a-z][^>]*\sdata-og-value="[^>]*>/gi)].map(([tag]) => {
    const attrs = attributes(tag);
    const label = attrs.get("data-og-label");
    if (!label) throw new Error(`${route}: data-og-value without data-og-label in ${tag}`);
    return { value: attrs.get("data-og-value") ?? "", label };
  });
}

async function* htmlFiles(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(full);
    else if (entry.name === "index.html") yield full;
  }
}

function routeOf(file) {
  const rel = path.relative(outDir, path.dirname(file)).split(path.sep).join("/");
  return rel ? `/${rel}/` : "/";
}

function readPage(file, html) {
  const route = routeOf(file);
  const headline = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  return {
    route,
    title: headline ? plain(headline) : meta(html, "property", "og:title"),
    description: meta(html, "property", "og:description") ?? meta(html, "name", "description") ?? "",
    image: meta(html, "property", "og:image"),
    stats: stats(html, route).slice(0, 3),
  };
}

function logo(svg) {
  return h("img", { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, width: 52, height: 52 });
}

function card({ route, title, description, stats }, icon) {
  const titleText = clampText(title, 96);
  const body = clampText(description, stats.length ? 140 : 170);

  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        backgroundColor: color.bg,
        backgroundImage: `radial-gradient(circle at 100% 0%, rgba(129, 140, 248, 0.22), rgba(11, 11, 13, 0) 55%)`,
        color: color.text,
      },
    },
    h(
      "div",
      { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } },
      h("div", { style: { display: "flex", alignItems: "center", gap: 16 } }, logo(icon), h("div", { style: { fontSize: 30, letterSpacing: -0.5 } }, siteHost)),
      h(
        "div",
        {
          style: {
            display: "flex",
            padding: "8px 18px",
            borderRadius: 999,
            border: `1px solid rgba(129, 140, 248, 0.45)`,
            backgroundColor: "rgba(129, 140, 248, 0.12)",
            color: color.accentStrong,
            fontSize: 22,
            letterSpacing: 2,
            textTransform: "uppercase",
          },
        },
        evenSpaces(socialCardEyebrow(route)),
      ),
    ),
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: 22 } },
      h("div", { style: { fontSize: socialTitleSize(titleText), lineHeight: 1.08, letterSpacing: -2, maxWidth: 1000 } }, evenSpaces(titleText)),
      body ? h("div", { style: { fontSize: 28, lineHeight: 1.4, color: color.secondary, maxWidth: 960 } }, evenSpaces(body)) : null,
    ),
    h(
      "div",
      { style: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderTop: `1px solid ${color.border}`, paddingTop: 24 } },
      stats.length
        ? h(
            "div",
            { style: { display: "flex", gap: 48 } },
            ...stats.map((stat) =>
              h(
                "div",
                { key: stat.label, style: { display: "flex", alignItems: "baseline", gap: 12 } },
                h("div", { style: { fontSize: 44, letterSpacing: -1, color: color.text } }, stat.value),
                h("div", { style: { fontSize: 22, color: color.secondary } }, evenSpaces(stat.label)),
              ),
            ),
          )
        : h("div", { style: { fontSize: 22, color: color.secondary } }, evenSpaces("Every claim linked to its primary source")),
      h("div", { style: { fontSize: 22, color: color.tertiary } }, socialCardUrl(siteHost, route)),
    ),
  );
}

async function render(page, icon, target) {
  const response = new ImageResponse(card(page, icon), SOCIAL_IMAGE_SIZE);
  const png = Buffer.from(await response.arrayBuffer());
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, png);
}

async function main() {
  try {
    await fs.access(outDir);
  } catch {
    console.error("out/ is missing: run `next build` before generating social images.");
    process.exit(1);
  }

  const icon = await fs.readFile(path.join(repoRoot, "app", "icon.svg"), "utf8");
  const problems = [];
  let home;
  let count = 0;

  for await (const file of htmlFiles(outDir)) {
    if (SKIPPED_ROUTES.has(routeOf(file))) continue;
    const page = readPage(file, await fs.readFile(file, "utf8"));
    const expected = socialImagePath(page.route);
    if (!page.title) {
      problems.push(`${page.route}: no <h1> or og:title to put on its card`);
      continue;
    }
    if (!page.image || new URL(page.image, "https://example.invalid").pathname !== expected) {
      problems.push(`${page.route}: og:image is ${page.image ?? "missing"}, expected ${expected} (build its metadata with buildMetadata)`);
      continue;
    }
    await render(page, icon, path.join(outDir, expected));
    if (page.route === "/") home = page;
    count += 1;
  }

  if (problems.length) {
    console.error(`Social image check failed for ${problems.length} page(s):\n${problems.map((line) => `  - ${line}`).join("\n")}`);
    process.exit(1);
  }
  if (!home) {
    console.error("Home page not found in out/: cannot render the default social preview.");
    process.exit(1);
  }

  // Pages outside buildMetadata (404) inherit the layout default.
  await render(home, icon, path.join(outDir, "social-preview.png"));
  console.log(`Rendered ${count} social preview cards into out/og/.`);
}

await main();
