/**
 * Writes the invented wish history of Help's pictures (`wishExport.mjs`) as a
 * file, to import into the Tracker by hand: for a demo, or a post's own
 * screenshots. No player's history is in it.
 *
 *   npm run demo-history    → scratch/demo-wish-history.xlsx
 *
 * ⚠ Add it to a new profile: a profile's imports merge, so in one that holds
 * a real history the two would mix.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { inventedExport } from './wishExport.mjs';

const OUT = 'scratch/demo-wish-history.xlsx';
mkdirSync('scratch', { recursive: true });
writeFileSync(OUT, inventedExport().buffer);
console.log(`wrote ${OUT}`);
