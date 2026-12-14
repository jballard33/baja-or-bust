import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const libraries = [
  'three',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/permanent-marker',
]
const licenses = libraries
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'bundle-notices',
      transformIndexHtml: (html) =>
        html.replace(
          '</body>',
          '<template id="licenses">' +
            licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
            '</template></body>',
        ),
    },
  ],
  build: { target: 'es2022' },
})
