// Writes src/syracuse/levels.json: H₂(n), E_n and max f_n for n = 1 … N with the same code the page runs.
// Usage: node scripts/syracuse-levels.mjs 18   (n = 18 needs about 4 GB of memory and 20 s)
import { writeFileSync } from 'node:fs';
import { computeLevels } from '../src/syracuse/syracuseLaw.js';

const N = Number(process.argv[2] ?? 18);
const rows = [];
computeLevels(N, ({ n, H2, E, maxF }) => rows.push({ n, H2, E, maxF }));
writeFileSync(new URL('../src/syracuse/levels.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n');
console.log(`wrote n = 1 … ${N}`);
