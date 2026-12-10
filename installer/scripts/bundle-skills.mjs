// Copies the toolkit's arc42-* skills and LICENSE into installer/ for packaging.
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
console.log(`bundle-skills: ${count} skills bundled, LICENSE copied`);
