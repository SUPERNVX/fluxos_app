package com.supernvx.fluxos;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.database.ContentObserver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "MediaLibrary")
public class MediaLibraryPlugin extends Plugin {

    private static final String TAG = "MediaLibrary";
    private static final String EVENT_LIBRARY_CHANGED = "libraryChanged";
    private static final int MAX_EMBEDDED_ART_BYTES = 2 * 1024 * 1024;
    private static final int THUMBNAIL_MAX_SIZE = 400;
    private static final int WEBP_QUALITY = 85;

    private static final String[] PROJECTION = {
        MediaStore.Audio.Media._ID,
        MediaStore.Audio.Media.TITLE,
        MediaStore.Audio.Media.ARTIST,
        MediaStore.Audio.Media.ALBUM,
        MediaStore.Audio.Media.ALBUM_ID,
        MediaStore.Audio.Media.DURATION,
        MediaStore.Audio.Media.TRACK,
        MediaStore.Audio.Media.YEAR,
        MediaStore.Audio.Media.DISPLAY_NAME,
        MediaStore.Audio.Media.RELATIVE_PATH,
        MediaStore.Audio.Media.DATA,
    };

    private static final String SELECTION = MediaStore.Audio.Media.IS_MUSIC + " != 0";
    private static final String SORT_ORDER = MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC";

    // Small pool: scanAudio is a single query, while the cover pass runs
    // getEmbeddedArt concurrently (bounded by the JS cover extraction
    // concurrency). A pool keeps parallel cover reads from serializing.
    private final ExecutorService executor = Executors.newFixedThreadPool(4);

    private ContentObserver contentObserver;

    @Override
    public void load() {
        super.load();
        registerContentObserver();
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        unregisterContentObserver();
        executor.shutdown();
    }

    @PluginMethod
    public void scanAudio(PluginCall call) {
        executor.execute(() -> {
            try {
                JSObject ret = new JSObject();
                ret.put("tracks", queryAudio());
                call.resolve(ret);
            } catch (Exception ex) {
                Log.e(TAG, "scanAudio failed", ex);
                call.reject("scanAudio failed: " + ex.getMessage(), ex);
            }
        });
    }

    /**
     * Extract the cover art embedded in a single audio file via
     * MediaMetadataRetriever, decode/resize it to 400x400 WebP directly in Java,
     * and persist it to Cache/covers/art_<sha1>.webp.
     *
     * Content-addressed hashing deduplicates identical artwork shared across
     * tracks of the same album, and writing the file natively eliminates 3
     * Base64 round-trips over the Capacitor bridge plus main-thread <canvas>
     * decoding in the WebView.
     */
    @PluginMethod
    public void getEmbeddedArt(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null || uri.isEmpty()) {
            call.reject("uri is required");
            return;
        }

        executor.execute(() -> {
            MediaMetadataRetriever retriever = new MediaMetadataRetriever();
            JSObject ret = new JSObject();
            try {
                Context context = getContext();
                retriever.setDataSource(context, Uri.parse(uri));
                byte[] picture = retriever.getEmbeddedPicture();
                if (picture != null && picture.length > 0 && picture.length <= MAX_EMBEDDED_ART_BYTES) {
                    String cachedUri = persistOptimizedCover(context, picture);
                    if (cachedUri != null) {
                        ret.put("fileUri", cachedUri);
                    } else {
                        ret.put("art", Base64.encodeToString(picture, Base64.NO_WRAP));
                    }
                }
            } catch (Exception ex) {
                Log.w(TAG, "getEmbeddedArt failed for " + uri, ex);
            } finally {
                try {
                    retriever.release();
                } catch (Exception ignored) {
                    // Nothing to clean up
                }
            }
            call.resolve(ret);
        });
    }

    private String persistOptimizedCover(Context context, byte[] picture) {
        if (context == null) return null;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(picture);
            StringBuilder sb = new StringBuilder("art_");
            for (int i = 0; i < 10 && i < digest.length; i++) {
                sb.append(String.format("%02x", digest[i] & 0xff));
            }
            String fileName = sb.append(".webp").toString();

            File coversDir = new File(context.getCacheDir(), "covers");
            if (!coversDir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                coversDir.mkdirs();
            }

            File outFile = new File(coversDir, fileName);
            if (outFile.exists() && outFile.length() > 0) {
                return Uri.fromFile(outFile).toString();
            }

            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(picture, 0, picture.length, bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
                return null;
            }

            int sampleSize = 1;
            int maxDim = Math.max(bounds.outWidth, bounds.outHeight);
            while (maxDim / (sampleSize * 2) >= THUMBNAIL_MAX_SIZE) {
                sampleSize *= 2;
            }

            BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
            decodeOpts.inSampleSize = sampleSize;
            Bitmap decoded = BitmapFactory.decodeByteArray(picture, 0, picture.length, decodeOpts);
            if (decoded == null) {
                return null;
            }

            Bitmap scaled = decoded;
            int w = decoded.getWidth();
            int h = decoded.getHeight();
            if (w > THUMBNAIL_MAX_SIZE || h > THUMBNAIL_MAX_SIZE) {
                int targetW;
                int targetH;
                if (w >= h) {
                    targetW = THUMBNAIL_MAX_SIZE;
                    targetH = Math.max(1, Math.round(((float) h / w) * THUMBNAIL_MAX_SIZE));
                } else {
                    targetH = THUMBNAIL_MAX_SIZE;
                    targetW = Math.max(1, Math.round(((float) w / h) * THUMBNAIL_MAX_SIZE));
                }
                scaled = Bitmap.createScaledBitmap(decoded, targetW, targetH, true);
                if (scaled != decoded) {
                    decoded.recycle();
                }
            }

            File tempFile = new File(coversDir, fileName + ".tmp." + Thread.currentThread().getId());
            try (FileOutputStream fos = new FileOutputStream(tempFile)) {
                Bitmap.CompressFormat format = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? Bitmap.CompressFormat.WEBP_LOSSY
                    : Bitmap.CompressFormat.WEBP;
                scaled.compress(format, WEBP_QUALITY, fos);
                fos.flush();
            } finally {
                scaled.recycle();
            }

            if (!tempFile.renameTo(outFile)) {
                // On Windows/FAT or race with another thread writing the same hash
                if (!outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempFile.delete();
                    return null;
                }
                //noinspection ResultOfMethodCallIgnored
                tempFile.delete();
            }

            return Uri.fromFile(outFile).toString();
        } catch (Exception ex) {
            Log.w(TAG, "persistOptimizedCover failed", ex);
            return null;
        }
    }

    private void registerContentObserver() {
        Context context = getContext();
        if (context == null || contentObserver != null) {
            return;
        }

        contentObserver = new ContentObserver(new Handler(Looper.getMainLooper())) {
            @Override
            public void onChange(boolean selfChange) {
                notifyListeners(EVENT_LIBRARY_CHANGED, new JSObject());
            }

            @Override
            public void onChange(boolean selfChange, Uri uri) {
                notifyListeners(EVENT_LIBRARY_CHANGED, new JSObject());
            }
        };

        context.getContentResolver().registerContentObserver(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, true, contentObserver
        );
        Log.d(TAG, "ContentObserver registered on MediaStore.Audio.Media");
    }

    private void unregisterContentObserver() {
        Context context = getContext();
        if (context != null && contentObserver != null) {
            context.getContentResolver().unregisterContentObserver(contentObserver);
            contentObserver = null;
            Log.d(TAG, "ContentObserver unregistered");
        }
    }

    private JSArray queryAudio() {
        JSArray tracks = new JSArray();
        Context context = getContext();
        if (context == null) {
            return tracks;
        }

        ContentResolver resolver = context.getContentResolver();
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;

        Cursor cursor = null;
        try {
            cursor = resolver.query(collection, PROJECTION, SELECTION, null, SORT_ORDER);
            if (cursor == null) {
                return tracks;
            }

            int colId = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
            int colTitle = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
            int colArtist = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
            int colAlbum = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
            int colAlbumId = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
            int colDuration = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
            int colTrack = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TRACK);
            int colYear = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.YEAR);
            int colDisplayName = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
            int colRelativePath = cursor.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH);
            int colData = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);

            while (cursor.moveToNext()) {
                long id = cursor.getLong(colId);
                String title = cursor.getString(colTitle);
                String artist = cursor.getString(colArtist);
                String album = cursor.getString(colAlbum);
                long albumId = cursor.getLong(colAlbumId);
                long durationMs = cursor.getLong(colDuration);
                int trackNo = cursor.getInt(colTrack);
                int year = cursor.getInt(colYear);
                String displayName = cursor.getString(colDisplayName);
                String relativePath = colRelativePath >= 0 ? cursor.getString(colRelativePath) : null;
                String dataPath = colData >= 0 ? cursor.getString(colData) : null;

                Uri contentUri = ContentUris.withAppendedId(
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id
                );

                JSObject obj = new JSObject();
                obj.put("mediaId", id);
                obj.put("title", title == null ? "" : title);
                obj.put("artist", artist == null ? "" : artist);
                obj.put("album", album == null ? "" : album);
                obj.put("albumId", albumId > 0 ? albumId : null);
                obj.put("duration", durationMs / 1000.0);
                obj.put("trackNumber", trackNo > 0 ? trackNo : null);
                obj.put("year", year > 0 ? year : null);
                obj.put("displayName", displayName == null ? "" : displayName);
                obj.put("contentUri", contentUri.toString());
                obj.put("relativePath", resolveRelativePath(relativePath, dataPath));
                obj.put("albumArtUri", albumId > 0 ? albumArtUri(albumId).toString() : null);
                tracks.put(obj);
            }
        } catch (SecurityException ex) {
            Log.e(TAG, "Permission denied querying MediaStore", ex);
            throw ex;
        } finally {
            if (cursor != null) {
                cursor.close();
            }
        }
        return tracks;
    }

    private static String resolveRelativePath(String relativePath, String dataPath) {
        if (relativePath != null && !relativePath.isEmpty()) {
            return relativePath;
        }
        if (dataPath != null) {
            int slash = dataPath.lastIndexOf('/');
            if (slash > 0) {
                return dataPath.substring(0, slash);
            }
        }
        return "";
    }

    private static Uri albumArtUri(long albumId) {
        Uri base = Uri.parse("content://media/external/audio/albumart");
        return ContentUris.withAppendedId(base, albumId);
    }
}
