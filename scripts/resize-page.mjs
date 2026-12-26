// WebView2 may update innerWidth before the layout passes for dvh and cqh.
// Measure an independent ruler, so a stale frame cannot masquerade as clipping.
// The actual overlap and bounds assertions still run immediately after resize.
export async function resizePage(page, width, height, selector) {
  const ruler = await page.evaluateHandle(selector => {
    const root = document.querySelector(selector)
    if (!root) return null
    const probe = document.createElement('i')
    probe.style.cssText = 'position:absolute;visibility:hidden;inset:0;width:100cqw;height:100cqh'
    root.append(probe)
    return probe
  }, selector)
  try {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.waitForFunction(([w, h, probe]) => {
      if (Math.abs(innerWidth - w) > 1 || Math.abs(innerHeight - h) > 1) return false
      const desk = document.querySelector('.workspace')
      if (Math.abs(desk.clientHeight - h) > 1 || Math.abs(desk.clientWidth - w) > 1) return false
      if (!probe?.isConnected) return true
      const root = probe.parentElement
      const bounds = root.getBoundingClientRect()
      const size = probe.getBoundingClientRect()
      return Math.abs(size.width - bounds.width) <= 1 &&
        (getComputedStyle(root).containerType !== 'size' || Math.abs(size.height - bounds.height) <= 1)
    }, [width, height, ruler])
  } finally {
    await ruler.evaluate(el => el?.remove())
    await ruler.dispose()
  }
}
