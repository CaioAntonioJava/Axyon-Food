import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const keys = ['DB_PASSWORD', 'DB_ROOT_PASSWORD', 'JWT_SECRET', 'DEMO_PASSWORD']
const env = keys.map(key => key + '=' + randomBytes(key === 'DEMO_PASSWORD' ? 10 : 32).toString('hex'))
writeFileSync(new URL('../.env', import.meta.url), env.join('\n') + '\n', { flag:'wx', mode:0o600 })
console.log('Arquivo .env criado. Use DEMO_PASSWORD para entrar no painel.')
