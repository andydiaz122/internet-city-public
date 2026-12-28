// The questions of town.test.mjs, asked of the houses as they are built.
import './paper.mjs';

globalThis.TOWN = './tests/realTown.mjs';
await import('./town.test.mjs');
