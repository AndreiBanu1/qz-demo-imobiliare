// Writes src/data/inventory.json from the geometry (spec §5.3). Run with `npm run inventory`.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildInventory, SEED } from "../src/core/inventory-gen";

const out = fileURLToPath(new URL("../src/data/inventory.json", import.meta.url));
const list = buildInventory(SEED);
writeFileSync(out, JSON.stringify(list, null, 2) + "\n");
console.log(`inventory: ${list.length} apartments → src/data/inventory.json`);
