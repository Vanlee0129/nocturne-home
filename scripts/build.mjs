import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const notices = await Promise.all(
  ["LICENSE", "THIRD_PARTY_NOTICES.md"].map((file) =>
    readFile(new URL(`../${file}`, import.meta.url), "utf8"),
  ),
);

await build({
  entryPoints: ["src/panel.ts"],
  outfile: "dist/nocturne-home.js",
  bundle: true,
  target: "es2022",
  format: "esm",
  loader: { ".css": "text", ".webp": "dataurl" },
  minify: true,
  legalComments: "eof",
  banner: { js: `/*!\n${notices.join("\n").replaceAll("*/", "* /").trim()}\n*/` },
});
