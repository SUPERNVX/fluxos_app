// scripts/patch-media-session.mjs
// Applies persistent patches to @capgo/capacitor-media-session.
//
// 1. Session-release patch (always): releases the previous MediaSessionCompat
//    before creating a new one. Without this, every service re-bind leaks an
//    active MediaSession, confusing Android media-button routing and Bluetooth
//    AVRCP controllers.
//
// 2. Action-mask patch (toggleable): some Bluetooth devices only respond to
//    plain ACTION_PLAY / ACTION_PAUSE instead of the combined
//    ACTION_PLAY_PAUSE | ACTION_PLAY / ACTION_PAUSE masks. Set
//    FLIP_ACTION_MASKS=1 to switch to plain masks, or unset/0 to restore the
//    combined capgo defaults. Both directions are idempotent.
//
// 4. Media-button routing patch (always): MediaSessionCallback has no
//    onMediaButtonEvent override, so headset presses that arrive as
//    KEYCODE_MEDIA_PLAY_PAUSE / KEYCODE_HEADSETHOOK are resolved by AndroidX
//    against the session's cached PlaybackState. While the WebView is throttled
//    in background that state lags one press behind: the first press after a
//    pause resolves to "pause" and is dropped, the second one resumes. The
//    override decides from the plugin's live state instead and consumes the
//    event, so it is never lost.
//
// 3. Always-actions patch (always): keeps ACTION_PLAY and ACTION_PAUSE in the
//    PlaybackState actions mask regardless of playback state. Android's media
//    button routing drops a KEYCODE_MEDIA_PLAY / KEYCODE_MEDIA_PAUSE when the
//    matching action is absent from the mask. After pausing, the plugin omits
//    ACTION_PAUSE, so a Bluetooth earbud whose toggle is translated to
//    MEDIA_PAUSE gets silently dropped on the first press (the second press,
//    translated to MEDIA_PLAY, works). Only the mask is affected — the
//    notification still shows the state-appropriate single button.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const target = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'node_modules',
  '@capgo',
  'capacitor-media-session',
  'android',
  'src',
  'main',
  'java',
  'com',
  'capgo',
  'mediasession',
  'MediaSessionService.java'
);

let source;
try {
  source = readFileSync(target, 'utf8');
} catch (error) {
  console.error(`[patch-media-session] Could not read ${target}:`, error.message);
  process.exit(1);
}

let patched = source;
let changed = false;

const connectBlock = `    public void connectAndInitialize(MediaSessionPlugin plugin, Intent intent) {
        this.plugin = plugin;

        mediaSession = new MediaSessionCompat(this, "CapgoMediaSession");`;

const connectReplacement = `    public void connectAndInitialize(MediaSessionPlugin plugin, Intent intent) {
        this.plugin = plugin;

        if (mediaSession != null) {
            mediaSession.release();
        }

        mediaSession = new MediaSessionCompat(this, "CapgoMediaSession");`;

const destroyBlock = `    public void destroy() {
        stopForeground(true);
        stopSelf();
    }`;

const destroyReplacement = `    public void destroy() {
        stopForeground(true);
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        stopSelf();
    }`;

// Always-actions patch: keep ACTION_PLAY / ACTION_PAUSE in the PlaybackState
// mask regardless of state so media keys are never dropped by Android routing.
// The notification buttons keep the original state filter for a clean UI.
const alwaysActionsBlock = `            for (String actionName : possibleActions) {
                if (plugin != null && plugin.hasActionHandler(actionName)) {
                    if ("play".equals(actionName) && playbackState != PlaybackStateCompat.STATE_PAUSED) {
                        continue;
                    }
                    if ("pause".equals(actionName) && playbackState != PlaybackStateCompat.STATE_PLAYING) {
                        continue;
                    }

                    if (playbackStateActions.containsKey(actionName)) {
                        activePlaybackStateActions = activePlaybackStateActions | playbackStateActions.get(actionName);
                    }

                    if (notificationActions.containsKey(actionName) && notificationBuilder != null) {
                        notificationBuilder.addAction(notificationActions.get(actionName));
                        if (possibleCompactViewActions.contains(actionName) && compactNotificationActionIndicesIndex < 3) {
                            activeCompactViewActionIndices[compactNotificationActionIndicesIndex] = notificationActionIndex;
                            compactNotificationActionIndicesIndex++;
                        }
                        notificationActionIndex++;
                    }
                }
            }`;

const alwaysActionsReplacement = `            for (String actionName : possibleActions) {
                if (plugin != null && plugin.hasActionHandler(actionName)) {
                    boolean stateFiltered = ("play".equals(actionName) && playbackState != PlaybackStateCompat.STATE_PAUSED)
                        || ("pause".equals(actionName) && playbackState != PlaybackStateCompat.STATE_PLAYING);

                    if (playbackStateActions.containsKey(actionName)) {
                        activePlaybackStateActions = activePlaybackStateActions | playbackStateActions.get(actionName);
                    }

                    if (!stateFiltered && notificationActions.containsKey(actionName) && notificationBuilder != null) {
                        notificationBuilder.addAction(notificationActions.get(actionName));
                        if (possibleCompactViewActions.contains(actionName) && compactNotificationActionIndicesIndex < 3) {
                            activeCompactViewActionIndices[compactNotificationActionIndicesIndex] = notificationActionIndex;
                            compactNotificationActionIndicesIndex++;
                        }
                        notificationActionIndex++;
                    }
                }
            }`;

const applyPatch = (block, replacement, label, required = true) => {
  if (patched.includes(replacement)) {
    console.log(`[patch-media-session] Already patched: ${label}`);
    return;
  }
  if (patched.includes(block)) {
    patched = patched.replace(block, replacement);
    console.log(`[patch-media-session] Applied: ${label}`);
    changed = true;
    return;
  }
  if (required) {
    throw new Error(`Patch block not found for ${label}`);
  }
  console.log(`[patch-media-session] Skipped: ${label} (block not present)`);
};

// Action-mask patch definitions.
// Combined = capgo default (ACTION_PLAY_PAUSE | ACTION_PLAY / ACTION_PAUSE).
// Plain = ACTION_PLAY / ACTION_PAUSE (works with some Bluetooth devices).
const maskPatchesPlain = [
  {
    label: 'notification play -> ACTION_PLAY',
    from: 'MediaButtonReceiver.buildMediaButtonPendingIntent(\n                    this,\n                    PlaybackStateCompat.ACTION_PLAY_PAUSE | PlaybackStateCompat.ACTION_PLAY\n                )',
    to: 'MediaButtonReceiver.buildMediaButtonPendingIntent(\n                    this,\n                    PlaybackStateCompat.ACTION_PLAY\n                )',
  },
  {
    label: 'notification pause -> ACTION_PAUSE',
    from: 'MediaButtonReceiver.buildMediaButtonPendingIntent(\n                    this,\n                    PlaybackStateCompat.ACTION_PLAY_PAUSE | PlaybackStateCompat.ACTION_PAUSE\n                )',
    to: 'MediaButtonReceiver.buildMediaButtonPendingIntent(\n                    this,\n                    PlaybackStateCompat.ACTION_PAUSE\n                )',
  },
  {
    label: 'playbackStateActions play -> ACTION_PLAY',
    from: 'playbackStateActions.put("play", PlaybackStateCompat.ACTION_PLAY_PAUSE | PlaybackStateCompat.ACTION_PLAY);',
    to: 'playbackStateActions.put("play", PlaybackStateCompat.ACTION_PLAY);',
  },
  {
    label: 'playbackStateActions pause -> ACTION_PAUSE',
    from: 'playbackStateActions.put("pause", PlaybackStateCompat.ACTION_PLAY_PAUSE | PlaybackStateCompat.ACTION_PAUSE);',
    to: 'playbackStateActions.put("pause", PlaybackStateCompat.ACTION_PAUSE);',
  },
];

const maskPatchesCombined = maskPatchesPlain.map((p) => ({
  label: p.label.replace(/-> .*/, '-> combined masks'),
  from: p.to,
  to: p.from,
}));

const applyMasks = (patches, modeLabel) => {
  for (const p of patches) {
    if (patched.includes(p.to)) {
      console.log(`[patch-media-session] Already ${modeLabel}: ${p.label}`);
      continue;
    }
    if (patched.includes(p.from)) {
      patched = patched.replace(p.from, p.to);
      console.log(`[patch-media-session] Applied ${modeLabel}: ${p.label}`);
      changed = true;
    } else {
      console.log(`[patch-media-session] Skipped ${modeLabel}: ${p.label} (block not present)`);
    }
  }
};

try {
  applyPatch(connectBlock, connectReplacement, 'release session in connectAndInitialize');
  applyPatch(destroyBlock, destroyReplacement, 'release session in destroy');
  applyPatch(alwaysActionsBlock, alwaysActionsReplacement, 'always include play/pause actions in mask');

  const usePlain = process.env.FLIP_ACTION_MASKS === '1';
  if (usePlain) {
    applyMasks(maskPatchesPlain, 'plain');
  } else {
    applyMasks(maskPatchesCombined, 'combined');
  }
} catch (error) {
  console.error('[patch-media-session]', error.message);
  process.exit(1);
}

if (changed) {
  writeFileSync(target, patched, 'utf8');
  console.log('[patch-media-session] Patch applied to', target);
} else {
  console.log('[patch-media-session] No changes needed');
}

// ─── Media-button routing (MediaSessionCallback + MediaSessionPlugin) ────────

const javaDir = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'node_modules',
  '@capgo',
  'capacitor-media-session',
  'android',
  'src',
  'main',
  'java',
  'com',
  'capgo',
  'mediasession'
);

const patchJavaFile = (fileName, patches) => {
  const filePath = join(javaDir, fileName);
  let source;
  try {
    source = readFileSync(filePath, 'utf8');
  } catch (error) {
    console.error(`[patch-media-session] Could not read ${filePath}:`, error.message);
    process.exit(1);
  }

  let next = source;
  for (const { block, replacement, label } of patches) {
    if (next.includes(replacement)) {
      console.log(`[patch-media-session] Already patched: ${label}`);
      continue;
    }
    if (next.includes(block)) {
      next = next.replace(block, replacement);
      console.log(`[patch-media-session] Applied: ${label}`);
      continue;
    }
    console.error(`[patch-media-session] Patch block not found for ${label}`);
    process.exit(1);
  }

  if (next !== source) {
    writeFileSync(filePath, next, 'utf8');
    console.log(`[patch-media-session] Patch applied to ${filePath}`);
  }
};

patchJavaFile('MediaSessionPlugin.java', [
  {
    label: 'expose current playback state',
    block: '    private boolean isPlaybackActive() {',
    replacement: `    public String getCurrentPlaybackState() {
        return playbackState;
    }

    private boolean isPlaybackActive() {`,
  },
]);

patchJavaFile('MediaSessionCallback.java', [
  {
    label: 'imports for media button handling',
    block: 'import android.support.v4.media.session.MediaSessionCompat;',
    replacement: `import android.content.Intent;
import android.support.v4.media.session.MediaSessionCompat;
import android.view.KeyEvent;`,
  },
]);

// Upgrade the injected handler to the current version. The method is always the
// last member of the class, so anything from its start to the closing brace is
// regenerated — this also upgrades files patched by an older run of the script.
const callbackFile = join(javaDir, 'MediaSessionCallback.java');
let callbackSource = readFileSync(callbackFile, 'utf8');

const MEDIA_BUTTON_METHOD = `    private static final String TAG = "CapgoMediaButton";
    private long lastMediaButtonHandledAt = 0;
    private long lastPauseFallbackAt = 0;
    private boolean pendingUpConsume = false;

    /**
     * Headset buttons usually arrive as KEYCODE_MEDIA_PLAY_PAUSE or
     * KEYCODE_HEADSETHOOK, and AndroidX resolves those against the session's
     * cached PlaybackState BEFORE the app sees them. That cache lags behind the
     * WebView while it is backgrounded, so the first press after a pause can be
     * delivered as KEYCODE_MEDIA_PAUSE even though the user wants play.
     */
    @Override
    public boolean onMediaButtonEvent(Intent mediaButtonEvent) {
        if (mediaButtonEvent == null) {
            return super.onMediaButtonEvent(null);
        }

        Object extra = mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
        if (!(extra instanceof KeyEvent)) {
            return super.onMediaButtonEvent(mediaButtonEvent);
        }

        KeyEvent event = (KeyEvent) extra;
        String state = plugin.getCurrentPlaybackState();
        Log.d(TAG, "mediaButton key=" + event.getKeyCode() + " action=" + event.getAction()
                + " repeat=" + event.getRepeatCount() + " pluginState=" + state
                + " sessionState=" + MediaSessionService.getLastPublishedState());

        if (event.getRepeatCount() > 0) {
            return true;
        }

        boolean isDown = event.getAction() == KeyEvent.ACTION_DOWN;
        long now = SystemClock.elapsedRealtime();

        if (isDown) {
            pendingUpConsume = false;
            if (dispatchMediaKey(event.getKeyCode(), now)) {
                lastMediaButtonHandledAt = now;
                pendingUpConsume = true;
                return true;
            }
            return super.onMediaButtonEvent(mediaButtonEvent);
        }

        // ACTION_UP must be consumed whenever its DOWN was handled, no matter
        // how long the press lasted — a held button must not fire twice. A lone
        // UP is still handled once (some PendingIntent paths only send that).
        if (pendingUpConsume) {
            pendingUpConsume = false;
            return true;
        }
        if (lastMediaButtonHandledAt != 0 && now - lastMediaButtonHandledAt < 500) {
            return true;
        }
        if (dispatchMediaKey(event.getKeyCode(), now)) {
            lastMediaButtonHandledAt = now;
            return true;
        }

        return super.onMediaButtonEvent(mediaButtonEvent);
    }

    private boolean dispatchMediaKey(int keyCode, long now) {
        String state = plugin.getCurrentPlaybackState();
        switch (keyCode) {
            case KeyEvent.KEYCODE_MEDIA_PLAY:
                if ("playing".equals(state)) {
                    Log.d(TAG, "dispatch: play ignored, already playing");
                    return true;
                }
                Log.d(TAG, "dispatch: play");
                onPlay();
                return true;
            case KeyEvent.KEYCODE_MEDIA_PAUSE:
                if (!"playing".equals(state)) {
                    // A pause for a transport that is already paused cannot be the
                    // user's intent: Android resolved PLAY_PAUSE with a stale state.
                    return dispatchPauseFallback(now, state);
                }
                Log.d(TAG, "dispatch: pause");
                onPause();
                return true;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_HEADSETHOOK:
                if ("playing".equals(state)) {
                    Log.d(TAG, "dispatch: pause (toggle)");
                    onPause();
                } else {
                    Log.d(TAG, "dispatch: play (toggle)");
                    onPlay();
                }
                return true;
            default:
                return false;
        }
    }

    private boolean dispatchPauseFallback(long now, String state) {
        if (now - lastPauseFallbackAt < 700) {
            Log.d(TAG, "dispatch: pause->play fallback suppressed");
            return true;
        }
        // Only rescue a pause that arrives right after the pause: that is when
        // the session state can be stale and PLAY_PAUSE gets mistranslated. A
        // bare PAUSE later is a real pause (car off, reconnect) and must not
        // start playback on its own.
        long sincePause = now - MediaSessionService.getLastPublishedStateAt();
        if (sincePause > 10000) {
            Log.d(TAG, "dispatch: pause->play fallback skipped (paused " + sincePause + "ms ago)");
            return true;
        }
        lastPauseFallbackAt = now;
        Log.d(TAG, "dispatch: pause->play fallback (pluginState=" + state + ")");
        onPlay();
        return true;
    }

`;

const regionStarts = [
  callbackSource.indexOf('    private static final String TAG = "CapgoMediaButton";'),
  callbackSource.indexOf('    private long lastMediaButtonHandledAt = 0;'),
  callbackSource.indexOf('    @Override\n    public boolean onMediaButtonEvent('),
].filter((index) => index >= 0);

if (regionStarts.length > 0) {
  let regionStart = Math.min(...regionStarts);
  // Drop the javadoc of the previous generation too, otherwise it stays
  // attached to the field that now opens the region.
  const before = callbackSource.slice(0, regionStart);
  const oldDoc = /(\n    \/\*\*[\s\S]*?\*\/\n)$/.exec(before);
  if (oldDoc) {
    regionStart -= oldDoc[1].length;
  }
  callbackSource = callbackSource.slice(0, regionStart) + callbackSource.slice(callbackSource.lastIndexOf('}'));
}

// Earlier runs could insert the same import twice; keep the first of each.
callbackSource = callbackSource
  .split('\n')
  .filter((line, index, lines) => !/^import .+;$/.test(line.trim()) || lines.indexOf(line) === index)
  .join('\n');

if (!callbackSource.includes('import android.content.Intent;')) {
  callbackSource = callbackSource.replace(
    'import android.support.v4.media.session.MediaSessionCompat;',
    'import android.content.Intent;\nimport android.os.SystemClock;\nimport android.support.v4.media.session.MediaSessionCompat;\nimport android.view.KeyEvent;'
  );
} else if (!callbackSource.includes('import android.os.SystemClock;')) {
  callbackSource = callbackSource.replace(
    'import android.content.Intent;',
    'import android.content.Intent;\nimport android.os.SystemClock;'
  );
}

if (!callbackSource.includes('import android.view.KeyEvent;')) {
  callbackSource = callbackSource.replace(
    'import android.support.v4.media.session.MediaSessionCompat;',
    'import android.support.v4.media.session.MediaSessionCompat;\nimport android.view.KeyEvent;'
  );
}

if (!callbackSource.includes('import android.util.Log;')) {
  callbackSource = callbackSource.replace(
    'import android.view.KeyEvent;',
    'import android.util.Log;\nimport android.view.KeyEvent;'
  );
}

const classEnd = callbackSource.lastIndexOf('}');
callbackSource = callbackSource.slice(0, classEnd) + MEDIA_BUTTON_METHOD + callbackSource.slice(classEnd);
writeFileSync(callbackFile, callbackSource, 'utf8');
console.log('[patch-media-session] Media-button handler written to', callbackFile);

// ─── Diagnostics: log what the native side actually receives and publishes ───
// These stay in the build on purpose. With the WebView throttled in background
// this log is the only way to see whether a headset press reached the app, how
// Android resolved it, and which state the session had when it arrived.
patchJavaFile('MediaSessionPlugin.java', [
  {
    label: 'log action callbacks',
    block: `    public void actionCallback(String action, JSObject data) {
        PluginCall handler = actionHandlers.get(action);`,
    replacement: `    public void actionCallback(String action, JSObject data) {
        PluginCall handler = actionHandlers.get(action);
        Log.d(TAG, "actionCallback " + action + " handler=" + (handler != null)
                + " dangling=" + (handler != null && PluginCall.CALLBACK_ID_DANGLING.equals(handler.getCallbackId())));`,
  },
]);

patchJavaFile('MediaSessionService.java', [
  {
    label: 'log published playback state',
    block: `            mediaSession.setPlaybackState(playbackStateBuilder.build());`,
    replacement: `            mediaSession.setPlaybackState(playbackStateBuilder.build());
            Log.d(TAG, "publish playbackState=" + playbackState);`,
  },
  {
    label: 'import SystemClock',
    block: `import android.os.Binder;`,
    replacement: `import android.os.Binder;\nimport android.os.SystemClock;`,
  },
  {
    label: 'record published state',
    block: `            mediaSession.setPlaybackState(playbackStateBuilder.build());
            Log.d(TAG, "publish playbackState=" + playbackState);`,
    replacement: `            lastPublishedState = playbackState;
            mediaSession.setPlaybackState(playbackStateBuilder.build());
            Log.d(TAG, "publish playbackState=" + playbackState);`,
  },
  {
    label: 'stamp state changes',
    block: `            lastPublishedState = playbackState;
            mediaSession.setPlaybackState(playbackStateBuilder.build());`,
    replacement: `            if (lastPublishedState != playbackState) {
                lastStateChangedAt = SystemClock.elapsedRealtime();
            }
            lastPublishedState = playbackState;
            mediaSession.setPlaybackState(playbackStateBuilder.build());`,
  },
]);

// Getters are inserted once, keyed on their own name: an array entry would
// match its own replacement on the next run and duplicate the fields.
const serviceFile = join(javaDir, 'MediaSessionService.java');
let serviceSource = readFileSync(serviceFile, 'utf8');
if (!serviceSource.includes('getLastPublishedStateAt')) {
  serviceSource = serviceSource.replace(
    '    public void update() {',
    `    private static volatile int lastPublishedState = PlaybackStateCompat.STATE_NONE;
    private static volatile long lastStateChangedAt = 0;

    public static int getLastPublishedState() {
        return lastPublishedState;
    }

    public static long getLastPublishedStateAt() {
        return lastStateChangedAt;
    }

    public void update() {`
  );
  writeFileSync(serviceFile, serviceSource, 'utf8');
  console.log('[patch-media-session] Applied: expose playback state getters');
}
