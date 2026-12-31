// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// config.json made from config/web_config.yml, the same way as in `yarn update-config`
let directory: string

beforeEach(() => { directory = mkdtempSync(join(tmpdir(), 'web-config-')) })
afterEach(() => rmSync(directory, { recursive: true }))

function readRoot(variables: Record<string, string> = {}) {
  // without the variables of the developer
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^DB_?INVENTORY_/.test(name)))
  execFileSync('node', ['node_scripts/prepare_config.js'], { env: { ...clean, ...variables, DBINVENTORY_CONFIG_DIR: directory } })
  return JSON.parse(readFileSync(join(directory, 'config.json'), 'utf8')).api.root
}

describe('web_config.yml', () => {
  it('points to the local API by default', () => {
    expect(readRoot()).toMatchObject({ protocol: 'http', host: 'localhost', port: '8000', base_path: '/' })
  })

  it('takes the address of the API from the variables', () => {
    const variables = { DBINVENTORY_PROTOCOL: 'https', DBINVENTORY_API_HOST: 'api.test', DBINVENTORY_API_PORT: '8443', DBINVENTORY_API_BASE_PATH: '/api/' }
    expect(readRoot(variables)).toMatchObject({ protocol: 'https', host: 'api.test', port: '8443', base_path: '/api/' })
  })

  it('does not take the port of the server for the host', () => {
    expect(readRoot({ DB_INVENTORY_API_PORT: '9000' }).host).toBe('localhost')
  })
})
