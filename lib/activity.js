// Served only to authenticated remote browsers. No polling or heartbeat renews a session.
function trackUserActivity() {
  window.dispatchEvent(new Event('dsh-remote:stop-activity'))
  const events = ['pointerdown', 'click', 'keydown', 'input', 'wheel', 'touchmove']
  let pendingAt = null, lastAttempt = -Infinity, timer = null, inFlight = false, disposed = false
  function schedule() {
    if (disposed || pendingAt === null || inFlight || timer !== null) return
    const wait = Math.max(0, 30000 - (performance.now() - lastAttempt))
    if (!wait) void send()
    else timer = setTimeout(() => { timer = null; void send() }, wait)
  }
  async function send() {
    if (disposed || pendingAt === null) return
    const ageMs = Math.max(0, Math.floor(performance.now() - pendingAt))
    pendingAt = null
    if (ageMs > 60000) return
    inFlight = true; lastAttempt = performance.now()
    try {
      const response = await fetch('/__dsh_remote/activity', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: true,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ageMs }),
      })
      if (!disposed && (response.status === 401 || response.status === 403)) {
        dispose(); window.location.replace('/__dsh_remote/login')
      }
    } catch { /* Try again only when another real operation occurs. */ }
    finally { inFlight = false; schedule() }
  }
  function activity(event) {
    if (!event.isTrusted || document.visibilityState !== 'visible' || !document.hasFocus()) return
    pendingAt = performance.now(); schedule()
  }
  function visibility() {
    // Flush an already recorded operation; hiding or showing a tab is not activity.
    if (document.visibilityState === 'hidden' && pendingAt !== null && !inFlight) {
      if (timer !== null) { clearTimeout(timer); timer = null }
      void send()
    }
  }
  function dispose() {
    disposed = true; pendingAt = null
    if (timer !== null) clearTimeout(timer)
    for (const event of events) document.removeEventListener(event, activity, true)
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('dsh-remote:stop-activity', dispose)
  }
  for (const event of events) document.addEventListener(event, activity, { capture: true, passive: true })
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('dsh-remote:stop-activity', dispose, { once: true })
}

export const activityScript = `(${trackUserActivity.toString()})();`
