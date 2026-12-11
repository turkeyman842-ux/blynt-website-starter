// Analytics foundation. Does nothing by default: no cookies, no network calls, no third party.
// To add a provider: write an adapter that sets window.blyntAnalyticsAdapter = { track(name, props) {} }
// AFTER the visitor's consent (where required) and ONLY once the privacy policy covers it.
(function () {
  window.blyntTrack = function (name, props) {
    var adapter = window.blyntAnalyticsAdapter;
    if (adapter && typeof adapter.track === 'function') {
      try { adapter.track(name, props || {}); } catch (e) { /* never break the page */ }
    }
  };
})();
