import qr from 'qrcode-generator'

export const downloadPage = 'https://liaoqunfeng.asia/daybreak/#download'
export const testDownloadPage = 'https://daybreak.test/daybreak/#download'

// Only a maintainer supplies the stable public landing page at build time.
// Never encode a notebook value, machine identifier or versioned installer.
export function downloadCode(value, test = false) {
  if (!value) return null
  if (value !== (test ? testDownloadPage : downloadPage)) {
    throw new Error('DAYBREAK_DOWNLOAD_URL does not match the reviewed download page')
  }
  const code = qr(0, 'Q')
  code.addData(value, 'Byte')
  code.make()
  const n = code.getModuleCount()
  if (n > 37) throw new Error('Use a shorter Daybreak download URL')
  const rows = Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => code.isDark(y, x) ? '1' : '0').join(''),
  )
  return { url: value, rows }
}
