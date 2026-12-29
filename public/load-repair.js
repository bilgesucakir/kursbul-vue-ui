// Repairs a page whose script or style files did not load, instead of leaving it blank.
// While a deploy spreads (a minute or two), Cloudflare can answer a missing /assets file with index.html, and the browser may keep that wrong answer.
// This waits a moment, fetches every file of the page again past the browser's cache, and loads the page once more: at most 3 times in 10 minutes.
// A classic script in <head>, before the app's own files (the Content-Security-Policy allows no inline script). src/router/index.ts asks for the same
// with the event 'kursbul:load-failed' when the file of the first page is missing.
;(function () {
  var KEY = 'kursbul.repair'
  var WINDOW = 10 * 60 * 1000
  var WAITS = [1500, 5000, 15000]
  var running = false

  function isAsset(url) {
    return typeof url === 'string' && url.indexOf(location.origin + '/assets/') === 0
  }

  function files() {
    var found = {}
    document.querySelectorAll('script[src], link[href]').forEach(function (el) {
      var url = el.src || el.href
      if (isAsset(url)) found[url] = true
    })
    performance.getEntriesByType('resource').forEach(function (r) {
      if (isAsset(r.name)) found[r.name] = true
    })
    return Object.keys(found)
  }

  function repair() {
    if (running || navigator.onLine === false) return
    var wait
    try {
      var now = Date.now()
      var tries = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(function (at) {
        return now - at < WINDOW
      })
      if (tries.length >= WAITS.length) return
      wait = WAITS[tries.length]
      sessionStorage.setItem(KEY, JSON.stringify(tries.concat(now)))
    } catch (e) {
      return // no storage: the tries cannot be counted, so nothing that could go round forever
    }
    running = true
    setTimeout(function () {
      Promise.all(
        files().map(function (url) {
          return fetch(url, { cache: 'reload' }).catch(function () {})
        }),
      ).then(function () {
        location.reload()
      })
    }, wait)
  }

  // A file that fails to load tells only its own element, so listen while the event goes down (capture)
  window.addEventListener(
    'error',
    function (e) {
      var el = e.target
      if (!el || (el.tagName !== 'SCRIPT' && el.tagName !== 'LINK')) return
      if (el.tagName === 'LINK' && el.rel !== 'stylesheet') return
      if (isAsset(el.src || el.href)) repair()
    },
    true,
  )
  window.addEventListener('kursbul:load-failed', repair)
})()
