// Use the same project and third-party notices in installers and portable builds.
// Paths are relative to the project root. Tauri expects paths relative to src-tauri.
export const notices = [
  ['LICENSE', 'MPL-2.0.txt'],
  ['NOTICE.md', 'Daybreak-notice.txt'],
  ['docs/assets.md', 'Daybreak-assets.txt'],
  ['src/features/postcards/photography.json', 'photography.json'],
  ...['licenses.md', 'OFL.txt', 'OFL-NotoSansSC.txt', 'LICENCE-lucide.txt', 'LICENSE-lunar.txt', 'LICENSE-native.txt']
    .map(file => ['dist/' + file, file]),
  ...['OFL-NotoSerifSC.txt', 'LICENSE-shadcn.txt'].map(file => ['controls/assets/' + file, file]),
]
