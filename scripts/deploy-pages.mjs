// Publica dist/ na branch gh-pages, sem depender de pacote externo.
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const dist = resolve(import.meta.dirname, '..', 'dist')
if (!existsSync(resolve(dist, 'index.html'))) {
  console.error('Rode "npm run build" antes de publicar.')
  process.exit(1)
}

const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim()
const git = (...args) => execFileSync('git', args, { cwd: dist, stdio: 'inherit' })

rmSync(resolve(dist, '.git'), { recursive: true, force: true })
git('init', '-b', 'gh-pages')
git('config', 'user.name', 'Dipolo-gif')
git('config', 'user.email', 'marileuseldinho@gmail.com')
git('add', '-A')
git('commit', '-m', 'deploy')
git('remote', 'add', 'origin', remote)
git('push', '-f', 'origin', 'gh-pages')
rmSync(resolve(dist, '.git'), { recursive: true, force: true })

console.log('\nPublicado na branch gh-pages.')
