// Makes the web app work offline. sw.js is written by scripts/build-web.mjs, so it doesn't exist in development
// or in the desktop app, which is always offline anyway.
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !document.querySelector('meta[name="dev"]')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Offline mode is not available:', error));
  });
}
