// Keep the offline HTML portable, including license notices for embedded assets.
import { readFile, writeFile } from 'node:fs/promises'

const path = 'artifacts/controls/index.html'
const html = await readFile(path, 'utf8')
const notices = await Promise.all([
  'artifacts/controls/licenses.md',
  'controls/assets/LICENSE-shadcn.txt',
  'controls/assets/OFL-NotoSerifSC.txt',
  'public/OFL-NotoSansSC.txt',
].map(file => readFile(file, 'utf8')))
const text = notices.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
await writeFile(path, html.replace('</body>', () => '<template id="third-party-notices">' + text + '</template></body>'))
