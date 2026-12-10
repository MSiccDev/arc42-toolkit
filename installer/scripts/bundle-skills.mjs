// Copies the toolkit's arc42-* skills, LICENSE and the consistency linter (script,
// language files, workflow template) into installer/ for packaging.
import { copyFileSync, cpSync, existsSync, readdirSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "..", "skills");
const target = join(here, "..", "skills");

if (!existsSync(source)) {
  console.error(`bundle-skills: ${source} not found`);
  process.exit(1);
}
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
let count = 0;
for (const name of readdirSync(source).sort()) {
  if (!name.startsWith("arc42-")) continue;
  cpSync(join(source, name), join(target, name), { recursive: true, dereference: true });
  count += 1;
}
copyFileSync(join(here, "..", "..", "LICENSE"), join(here, "..", "LICENSE"));

// The linter keeps its repository layout under lint/, so lint/scripts/languages/ sits
// beside lint/scripts/arc42-lint.py as it must in an installed repository.
const repo = join(here, "..", "..");
const lint = join(here, "..", "lint");
rmSync(lint, { recursive: true, force: true });
const lintFiles = [
  "scripts/arc42-lint.py",
  ...readdirSync(join(repo, "scripts", "languages"))
    .filter((n) => n.endsWith(".json"))
    .sort()
    .map((n) => `scripts/languages/${n}`),
  "templates/arc42-lint.yml",
];
for (const rel of lintFiles) {
  mkdirSync(dirname(join(lint, rel)), { recursive: true });
  copyFileSync(join(repo, rel), join(lint, rel));
}
console.log(`bundle-skills: ${count} skills bundled, LICENSE copied, ${lintFiles.length} linter files bundled`);
