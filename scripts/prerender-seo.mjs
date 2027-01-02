#!/usr/bin/env node
/**
 * Prerender the public landing page into dist/index.html so crawlers that do
 * not execute JavaScript still receive the page copy, FAQ and structured data.
 */
import { readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build } from "vite";

const root = resolve(new URL("..", import.meta.url).pathname);
const ssrDir = resolve(root, ".prerender");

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
  const { renderLanding } = await import(moduleUrl);
  const { html, jsonLd } = renderLanding();

  const indexPath = resolve(root, "dist/index.html");
  let index = await readFile(indexPath, "utf8");
  const marker = '<div id="root"></div>';
  if (!index.includes(marker)) {
    throw new Error("dist/index.html does not contain the root mount point");
  }
  index = index.replace(marker, `<div id="root">${html}</div>`);

  if (!index.includes("application/ld+json")) {
    const serialized = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
    index = index.replace(
      "</head>",
      `    <script type="application/ld+json">${serialized}</script>\n  </head>`,
    );
  }

  await writeFile(indexPath, index);
  console.log(
    `Prerendered landing page (${html.length} chars) with JSON-LD into dist/index.html`,
  );
} finally {
  await rm(ssrDir, { recursive: true, force: true });
}
