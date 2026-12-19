// Fails (exit 1) when the main JavaScript bundle is larger than the budget.
// Run after `npm run build`: node scripts/check-bundle.mjs
import { readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BUDGET_BYTES = 300 * 1024;
const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, "..", "dist", "assets");

const mains = readdirSync(assets).filter((f) => /^index-.*\.js$/.test(f));
if (mains.length !== 1) {
  console.error(`Expected one dist/assets/index-*.js, found ${mains.length}. Run npm run build first.`);
  process.exit(1);
}

const size = statSync(join(assets, mains[0])).size;
const kb = (size / 1024).toFixed(1);
if (size > BUDGET_BYTES) {
  console.error(`FAIL ${mains[0]} is ${size} bytes (${kb} KB), over the ${BUDGET_BYTES} byte (300 KB) budget.`);
  process.exit(1);
}
console.log(`OK ${mains[0]} is ${size} bytes (${kb} KB), within the 300 KB budget.`);
