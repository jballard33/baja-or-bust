import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { gameOrigin, milestones } from '../src/milestones.js'

// Generate the viewer outside the repository and dist. Only the key digest is deployed.
const directory = join(homedir(), '.local', 'share', 'baja-or-bust', 'analytics')
const keyPath = join(directory, 'reader.key')
const reportPath = join(directory, 'Gameplay.html')
const config = new URL('../worker/reader.json', import.meta.url)
const rotate = process.argv.includes('--rotate')
mkdirSync(directory, { recursive: true, mode: 0o700 })
if (rotate || !existsSync(config)) {
  const key = randomBytes(32).toString('hex')
  const sha256 = createHash('sha256').update(key).digest('hex')
  writeFileSync(keyPath, key, { mode: 0o600, flag: rotate ? 'w' : 'wx' })
  writeFileSync(config, JSON.stringify({ sha256 }, null, 2) + '\n')
}
if (!existsSync(keyPath)) throw new Error('No local report key. See the owner instructions in README.md.')
const key = readFileSync(keyPath, 'utf8').trim()
if (createHash('sha256').update(key).digest('hex') !== JSON.parse(readFileSync(config)).sha256) {
  throw new Error('The local reader key does not match this deployment.')
}
const template = readFileSync(new URL('./report.html', import.meta.url), 'utf8')
const fonts = new URL('../node_modules/@fontsource/barlow-condensed/', import.meta.url)
const page = template
  .replaceAll('__GAME_ORIGIN__', gameOrigin)
  .replace(
    '__BARLOW__',
    readFileSync(new URL('files/barlow-condensed-latin-800-normal.woff2', fonts), 'base64'),
  )
  .replace('__LICENSE__', () => readFileSync(new URL('LICENSE', fonts), 'utf8'))
  .replace('__LABELS__', JSON.stringify(milestones))
  .replace('__READER_KEY__', key)
writeFileSync(reportPath, page, { mode: 0o600 })
console.log('Private gameplay report saved to', reportPath)
