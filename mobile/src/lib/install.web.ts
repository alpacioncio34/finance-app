import { isIOS } from '@/lib/ios';

/** True in Safari on an iPhone or iPad, false once the app is opened from the Home Screen. */
export function needsInstall(): boolean {
  return isIOS() && !window.matchMedia('(display-mode: standalone)').matches && !(navigator as { standalone?: boolean }).standalone;
}
