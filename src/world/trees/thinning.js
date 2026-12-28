// How trees get simpler with distance, in metres. Shared by the lists of trees and by the shaders that shrink what is about to go.
export const WOOD = [0, 12, 24, 56]; // where each version of the wood starts, see DETAIL in wood.js
export const LEAVES = [0, 24, 48, 90]; // the first list has folded sprays, the others flat ones, and ever fewer of them
export const FULL = 20; // up to here every spray is drawn
export const THIN = 0.1; // share of the sprays that is left at the end of the street
export const FADE = 0.12; // share of the queue that is shrinking at any distance

/** Share of the sprays that is still there. */
export const share = (metres) => Math.max(THIN, Math.min(1, FULL / Math.max(metres, 0.01)));
