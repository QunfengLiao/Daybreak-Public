import assert from 'node:assert/strict'

// The QA WebView always mutes the OS output. Measure the signal going to the
// destination, without recording the microphone or changing system volume.
export async function soundChecks({ runWindow, button, screenshot, visit }) {
  await runWindow(async p => {
    await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await button(p, '翻开手帐').click()
    await visit(p, 'focus')
    const audio = p.locator('.focus-sounds')
    const volume = audio.getByRole('slider', { name: '环境声音量' })
    const action = name => button(p, name).click()
    const active = value => p.locator('.focus-sounds[data-playing=' + value + ']').waitFor({ state: 'attached' })
    await p.evaluate(() => {
      const connect = AudioNode.prototype.connect
      const contexts = new Set()
      const meters = []
      const start = AudioBufferSourceNode.prototype.start
      window.fieldLoops = []
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.loop) {
          const { sampleRate, numberOfChannels } = this.buffer
          const left = this.buffer.getChannelData(0)
          const a = Math.round(sampleRate * this.loopStart), b = Math.round(sampleRate * this.loopEnd)
          const peak = left.reduce((n, value) => Math.max(n, Math.abs(value)), 0)
          window.fieldLoops.push({ length: (b - a) / sampleRate, numberOfChannels, peak,
            jump: Math.abs(left[b - 1] - left[a]) })
        }
        return start.apply(this, args)
      }
      AudioNode.prototype.connect = function(...args) {
        if (args[0] === this.context.destination) {
          const meter = this.context.createAnalyser()
          meter.fftSize = 2048
          connect.call(this, meter)
          contexts.add(this.context)
          meters.push(meter)
        }
        return connect.apply(this, args)
      }
      window.measureBed = () => {
        const values = new Float32Array(2048)
        meters.at(-1)?.getFloatTimeDomainData(values)
        const peak = values.reduce((n, v) => Math.max(n, Math.abs(v)), 0)
        return { peak, running: Array.from(contexts).filter(c => c.state === 'running').length }
      }
    })
    await active(false)
    assert.equal(await button(p,'关闭环境声').getAttribute('aria-pressed'), 'true')
    await screenshot(p, 'sounds-off')
    await action('鸟鸣')
    await active(false)
    await action('试听 6 秒')
    await active(true)
    for (const name of ['鸟鸣', '炉火', '海浪', '细雨']) {
      await action(name)
      await active(true)
      await p.waitForFunction(() => window.measureBed().peak > .001)
      const {peak, running} = await p.evaluate(() => window.measureBed())
      assert(peak < 1 && running === 1, 'Silent, clipped or overlapping audio: ' + name)
    }
    const loops = await p.evaluate(() => window.fieldLoops)
    assert.equal(loops.length,4)
    assert.deepEqual(loops.map(l => Math.round(l.length)), [49,90,98,94])
    for (const { numberOfChannels, peak, jump } of loops) {
      assert.equal(numberOfChannels, 2)
      assert(peak > .02 && peak < 1 && jump < .09, JSON.stringify({ peak, jump }))
    }
    await action('停止试听')
    await active(false)
    await p.waitForFunction(() => !window.measureBed().running)
    // Hold the decoder open, cancel the preview, and finish it late. The
    // stale result must neither produce sound nor replace a newer recording.
    await p.evaluate(() => {
      const decode = AudioContext.prototype.decodeAudioData
      AudioContext.prototype.decodeAudioData = async function(...args) {
        AudioContext.prototype.decodeAudioData = decode
        const data = await decode.apply(this, args)
        await new Promise(resolve => { window.releaseRecording = resolve })
        return data
      }
    })
    await action('试听 6 秒')
    await p.waitForFunction(() => !!window.releaseRecording)
    await action('停止试听')
    await p.evaluate(() => window.releaseRecording())
    await p.waitForFunction(() => !window.measureBed().running)
    assert.equal(await p.evaluate(() => window.fieldLoops.length),4)
    // A temporary local read failure is recoverable without starting a timer.
    await p.evaluate(() => {
      const read = window.fetch
      window.fetch = (url, ...args) => {
        if (String(url).endsWith('.mp3')) {
          window.fetch = read
          return Promise.reject(new Error('Local recording missing'))
        }
        return read(url, ...args)
      }
    })
    await action('试听 6 秒')
    await action('重试播放')
    await active(true)
    await action('停止试听')
    await active(false)
    await volume.press('Home')
    assert(await button(p, '试听 6 秒').isDisabled())
    await volume.press('PageUp')
    await volume.press('PageUp')
    await volume.press('PageUp')
    assert.equal(await volume.inputValue(), '30')
    await p.getByLabel('专注事项', { exact: true }).fill('复习今天的笔记')
    await action('25 分')
    await p.mouse.move(1, 1)
    await screenshot(p, 'sounds-ready')
    await p.setViewportSize({ width: 320, height: 560 })
    await screenshot(p, 'sounds-ready-320')
    assert(await p.locator('.focus-ledger').evaluate(el =>
      el.getBoundingClientRect().bottom <= el.closest('.chapter').getBoundingClientRect().bottom + 1))
    await p.setViewportSize({ width: 1060, height: 800 })
    // The last check looks in today's history. Keep the simulated focus
    // session on this date even when the machine is close to midnight.
    const start = new Date().setHours(12, 0, 0, 0)
    await p.clock.setFixedTime(start)
    await action('开始专注')
    await active(true)
    await p.waitForFunction(() => window.measureBed().peak > .001)
    await action('到时提醒')
    assert.equal(await button(p, '静默提醒').getAttribute('aria-pressed'), 'true')
    await action('关闭提醒设置')
    await visit(p, 'journal')
    await active(true)
    await visit(p, 'focus')
    await action('暂停')
    await active(false)
    await p.waitForFunction(() => !window.measureBed().running)
    await p.reload()
    await visit(p, 'focus')
    await active(false)
    assert.equal(await button(p, '细雨').getAttribute('aria-pressed'), 'true')
    assert.equal(await volume.inputValue(), '30')
    await action('继续')
    await active(true)
    await action('海浪')
    await p.mouse.move(1, 1)
    await screenshot(p, 'sounds-running')
    await action('切换到深色')
    await p.mouse.move(1, 1)
    await screenshot(p, 'sounds-dark')
    await action('切换到浅色')
    await p.mouse.move(1, 1)
    for (const [width,height] of [[320,560],[390,820],[768,660],[1060,530],[1760,990]]) {
      await p.setViewportSize({ width, height })
      await screenshot(p, 'sounds-' + width)
      assert(await audio.evaluate(el => {
        const limit = el.closest('.chapter').getBoundingClientRect()
        const root = el.closest('.focus-page')
        return el.scrollWidth <= el.clientWidth + 1 && root.scrollWidth <= root.clientWidth + 1 &&
          ['[role=timer]', '.sound-choices', '.sound-level', '.pause', '.finish'].every(s => {
            const r = root.querySelector(s).getBoundingClientRect()
            return r.top >= limit.top - 1 && r.bottom <= limit.bottom + 1
          })
      }), 'Focus controls clipped at ' + width)
    }
    await action('关闭环境声')
    await active(false)
    await action('鸟鸣')
    await active(true)
    await p.reload()
    await visit(p, 'focus')
    await active(false)
    await action('播放环境声')
    await active(true)
    await p.clock.setFixedTime(start + 26 * 60_000)
    await p.locator('.finish-notice').waitFor()
    await active(false)
    await action('知道了')
    await action('专注记录')
    await p.locator('.record-row').first().waitFor()
    assert.equal(await p.locator('.record-row').count(), 1)
    await action('关闭专注记录')
    await action('试听 6 秒')
    await active(true)
    await p.locator('.focus-sounds[data-playing=false]').waitFor({ timeout: 9000 })
  })
}
