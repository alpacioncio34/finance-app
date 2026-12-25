/** Whether a browser runs on an iPhone or iPad. iPads call themselves Macs, but a Mac has no touch screen. */
export function isIOS(): boolean {
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
}
