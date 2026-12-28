// Paint colours. Tints are linear light, so always go through linear('#hex') instead of typing numbers.
import { Color } from 'three/webgpu';

const colour = new Color();
export function linear(hex) { colour.set(hex); return [colour.r, colour.g, colour.b]; }
export const mixTint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const scaleTint = (a, k) => a.map((v) => v * k);

/** The colour of an unvisited link. Only things you can enter may use it. */
export const LINK = '#0000EE';
export const VISITED = '#551A8B';
