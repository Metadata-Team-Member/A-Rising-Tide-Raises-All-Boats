// Bundle src/ (with three.js and the inlined Blender models) into one classic
// script, js/app.js, so the page needs no CDN, no module loader and no server.
import { build } from "esbuild";

await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  format: "iife",
  target: ["es2019"],
  minify: true,
  legalComments: "eof",
  loader: { ".glb": "binary" },
  outfile: "js/app.js",
  logLevel: "info",
});
