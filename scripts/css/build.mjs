// Compile le design system Tailwind d'Atlas Voyage.
//   node scripts/css/build.mjs           -> compilation minifiée (css/tw-base.css + css/app.css)
//   node scripts/css/build.mjs --watch   -> recompilation à chaque modification (HTML, JS, CSS source)
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const watch = process.argv.includes("--watch");
// Appel direct de la CLI avec Node : évite les problèmes de shell (chemins avec espaces sous Windows).
const cli = path.join(root, "node_modules", "tailwindcss", "lib", "cli.js");

const targets = [
  ["frontend/css/tailwind/base.css", "frontend/css/tw-base.css"],
  ["frontend/css/tailwind/app.css", "frontend/css/app.css"],
];

const runs = targets.map(([input, output]) => new Promise((resolve, reject) => {
  const args = [cli, "-c", "tailwind.config.js", "-i", input, "-o", output, watch ? "--watch=always" : "--minify"];
  // Dans Docker (montage Windows -> Linux), les événements de fichiers ne passent pas : scrutation.
  if (watch && process.env.TAILWIND_POLL === "1") args.push("--poll");
  const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit" });
  child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${input} : code ${code}`))));
}));

Promise.all(runs).then(
  () => console.log("CSS Tailwind compilé : frontend/css/tw-base.css, frontend/css/app.css"),
  (err) => { console.error(err.message); process.exit(1); },
);
