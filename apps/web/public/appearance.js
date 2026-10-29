// Sets <html data-appearance> before the first paint (014 FR-004). A classic external script
// because the CSP allows no inline script. src/app/appearance.ts reconciles it with kv on boot.
(function () {
  var value = 'system';
  try {
    var stored = localStorage.getItem('ss.appearance');
    if (stored === 'dark' || stored === 'light' || stored === 'system') value = stored;
  } catch {
    // Storage blocked: keep system.
  }
  document.documentElement.setAttribute('data-appearance', value);
})();
