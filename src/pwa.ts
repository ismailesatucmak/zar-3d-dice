import { registerSW } from 'virtual:pwa-register';

type CapacitorGlobal = { isNativePlatform?: () => boolean };

/** Offline support for the browser version. The Android app ships its files, so it skips this. */
export function registerPwa(): void {
  const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (capacitor?.isNativePlatform?.()) return;
  if (!('serviceWorker' in navigator)) return;
  registerSW({ immediate: true });
}
