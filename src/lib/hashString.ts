// src/lib/hashString.ts

/**
 * FNV-1a 32-bit hash, returned as base36.
 * Deterministic across sessions — used to derive stable identifiers
 * (e.g. track IDs from file URIs) that survive rescans.
 */
export const hashString = (input: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};
