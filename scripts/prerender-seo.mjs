#!/usr/bin/env node
/**
 * Prerender the public landing page and Trust & Privacy page into dist/ so
 * crawlers that do not execute JavaScript receive route-specific copy, head
 * metadata and structured data.
 */
import { readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build } from "vite";

const root = resolve(new URL("..", import.meta.url).pathname);
const ssrDir = resolve(root, ".prerender");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function replaceRequired(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`Could not find ${label} in dist/index.html`);
  return html.replace(pattern, replacement);
}

function applyTrustHead(html, trust) {
  const title = escapeHtml(trust.title);
  const description = escapeHtml(trust.description);
  const url = escapeHtml(trust.url);
  let out = replaceRequired(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${title}</title>`,
    "title",
  );
  out = replaceRequired(
    out,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${description}" />`,
    "description",
  );
  out = replaceRequired(
    out,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${url}" />`,
    "canonical",
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${title}" />`,
    "og:title",
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${description}" />`,
    "og:description",
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${url}" />`,
    "og:url",
  );
  out = replaceRequired(
    out,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${title}" />`,
    "twitter:title",
  );
  out = replaceRequired(
    out,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${description}" />`,
    "twitter:description",
  );
  return out;
}

try {
  await build({
    root,
    logLevel: "warn",
    build: {
      ssr: resolve(root, "src/entry-server.tsx"),
      outDir: ssrDir,
      emptyOutDir: true,
      copyPublicDir: false,
      rollupOptions: {
        output: { entryFileNames: "entry-server.js" },
      },
    },
  });

  const moduleUrl = pathToFileURL(resolve(ssrDir, "entry-server.js")).href;
  const { renderLanding, renderTrust } = await import(moduleUrl);
  const landing = renderLanding();
  const trust = renderTrust();

  const indexPath = resolve(root, "dist/index.html");
  const originalIndex = await readFile(indexPath, "utf8");
  const marker = '<div id="root"></div>';
  if (!originalIndex.includes(marker)) {
    throw new Error("dist/index.html does not contain the root mount point");
  }

  // Landing page.
  let index = originalIndex.replace(marker, `<div id="root">${landing.html}</div>`);
  const serialized = JSON.stringify(landing.jsonLd).replace(/</g, "\\u003c");
  index = index.replace(
    "</head>",
    `    <script type="application/ld+json">${serialized}</script>\n  </head>`,
  );
  await writeFile(indexPath, index);

  // Trust & Privacy page (served for /trust and /privacy).
  let trustHtml = originalIndex.replace(marker, `<div id="root">${trust.html}</div>`);
  trustHtml = applyTrustHead(trustHtml, trust);
  await writeFile(resolve(root, "dist/trust.html"), trustHtml);

  console.log(
    `Prerendered landing (${landing.html.length} chars) + Trust page (${trust.html.length} chars) into dist/`,
  );
} finally {
  await rm(ssrDir, { recursive: true, force: true });
}
