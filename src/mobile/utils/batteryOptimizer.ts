import { Capacitor } from '@capacitor/core';


export const BatteryOptimizer = {
    isSupported: () => Capacitor.getPlatform() === 'android',

    requestPermission: async (): Promise<boolean> => {
        if (Capacitor.getPlatform() !== 'android') return false;

        return new Promise((resolve) => {
            try {
                // @ts-expect-error - cordova-plugin-intent adds this to window
                const intentShim = window.plugins?.intentShim;

                if (!intentShim) {
                    console.error("IntentShim not found (plugin missing?)");
                    resolve(false);
                    return;
                }

                const intent = {
                    action: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
                    data: 'package:com.supernvx.fluxos' // App ID confirmed in capacitor.config.ts
                };

                intentShim.startActivity(intent,
                    () => {
                        resolve(true); // We assume success if activity started, user must confirm
                    },
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (err: any) => {
                        console.error("Failed to start battery optimization intent:", err);
                        resolve(false);
                    }
                );
            } catch (error) {
                console.error("Error in battey optimization request:", error);
                resolve(false);
            }
        });
    },

    openSettings: async () => {
        // Fallback to opening details settings
        try {
            // @ts-expect-error - cordova-plugin-intent adds this to window
            const intentShim = window.plugins?.intentShim;
            if (intentShim) {
                intentShim.startActivity({
                    action: 'android.settings.APPLICATION_DETAILS_SETTINGS',
                    data: 'package:com.supernvx.fluxos'
                }, () => { }, () => { });
            }
        } catch (e) {
            console.error("Failed to open settings", e);
        }
    }
};
