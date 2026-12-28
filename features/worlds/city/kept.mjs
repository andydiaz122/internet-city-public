/** What the vault knows under this name, or undefined. */
export const kept = (vault, kind, id) => vault.all(kind).find((entry) => entry.id === id)?.value;
