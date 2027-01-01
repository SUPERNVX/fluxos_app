import type { Track } from '../mobile/types';

interface ComputedArtist {
  id: string;
  name: string;
  trackCount: number;
  coverUrl: string | null;
}

interface ComputedAlbum {
  id: string;
  name: string;
  artist: string;
  trackCount: number;
  coverUrl: string | null;
  year?: number;
}

/**
 * Compute artists and albums from a list of tracks.
 * Used for consistent library saving across useLibrary and SettingsPage.
 */
export const computeMetadata = (trackList: Track[]) => {
  const artistMap = new Map<string, { tracks: Track[]; coverUrl: string | null }>();
  for (const track of trackList) {
    const existing = artistMap.get(track.artist);
    if (existing) {
      existing.tracks.push(track);
      if (!existing.coverUrl && track.coverUrl) existing.coverUrl = track.coverUrl;
    } else {
      artistMap.set(track.artist, { tracks: [track], coverUrl: track.coverUrl });
    }
  }
  const computedArtists: ComputedArtist[] = Array.from(artistMap.entries()).map(
    ([name, data]) => ({
      id: `artist_${name}`,
      name,
      trackCount: data.tracks.length,
      coverUrl: data.coverUrl,
    }),
  );

  const albumMap = new Map<
    string,
    { name: string; artist: string; tracks: Track[]; coverUrl: string | null; year?: number }
  >();
  for (const track of trackList) {
    if (!track.album) continue;
    // Key joins with '_' but the raw album name is stored alongside — parsing
    // the key back would corrupt names when the artist contains '_' (AC/DC).
    const key = `${track.album}_${track.artist}`;
    const existing = albumMap.get(key);
    if (existing) {
      existing.tracks.push(track);
      if (!existing.coverUrl && track.coverUrl) existing.coverUrl = track.coverUrl;
    } else {
      albumMap.set(key, {
        name: track.album,
        artist: track.artist,
        tracks: [track],
        coverUrl: track.coverUrl,
      });
    }
  }
  const computedAlbums: ComputedAlbum[] = Array.from(albumMap.entries()).map(
    ([key, data]) => ({
      id: `album_${key}`,
      name: data.name,
      artist: data.artist,
      trackCount: data.tracks.length,
      coverUrl: data.coverUrl,
      year: data.year,
    }),
  );

  return { computedArtists, computedAlbums };
};
