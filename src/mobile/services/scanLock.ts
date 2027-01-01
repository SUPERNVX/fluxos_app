// src/mobile/services/scanLock.ts
// Process-wide mutex shared by every library-writing flow
// (useLibrary.refresh, useFolderScan handlers). Prevents concurrent
// saveLibrary calls from racing their read-modify-write cycles.

let locked = false;

export const scanLock = {
  /** Try to acquire; returns false when a scan is already in progress. */
  acquire(): boolean {
    if (locked) return false;
    locked = true;
    return true;
  },

  release(): void {
    locked = false;
  },

  isLocked(): boolean {
    return locked;
  },
};
