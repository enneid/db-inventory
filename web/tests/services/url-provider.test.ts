import { describe, expect, it } from 'vitest'
import { NullDependencyError } from '../../libs/exception'
import { ConfigService } from '../../services/config-service'
import { RequestService } from '../../services/request-service'
import { UrlProvider } from '../../services/url-provider'

const root = {
  host: 'api.test',
  protocol: 'https',
  port: 8000 as number | string,
  origin_url: '%{protocol}://%{host}%{port}',
  action_url: '%{origin_url}/%{path}',
  corsmode: 'same-origin',
  credentials: 'true',
  from_base: 'false',
  crud_path: '%{resource}',
  crud_member_path: '%{crud_path}/%{id}',
  crud: {
    index_path: '%{crud_path}',
    index_method: 'get',
    count_path: '%{crud_path}/count',
    count_method: 'get',
    show_path: '%{crud_member_path}',
    show_method: 'get',
    create_path: '%{crud_path}',
    create_method: 'post',
    update_path: '%{crud_member_path}',
    update_method: 'put',
    remove_path: '%{crud_member_path}',
    remove_method: 'delete',
  },
}

const api = {
  login_path: 'auth/login',
  login_method: 'post',
  admin: {
    module: 'admin',
    departments: { resource: 'departments' },
    users: {
      resource: 'users',
      change_password_path: '%{crud_member_path}/change_password',
      change_password_method: 'put',
    },
  },
  // overrides crud_path for the whole module, and once more for a single resource
  reports: {
    module: 'reports',
    crud_path: '%{module}/%{resource}',
    daily: { resource: 'daily' },
    archive: { resource: 'archive', crud_path: 'old/%{resource}' },
  },
}

function createProvider(rootOverrides: Partial<typeof root> = {}) {
  const config = { api: { ...api, root: { ...root, ...rootOverrides } } }
  const requests = { fetch: async () => config } as unknown as RequestService
  return new UrlProvider(new ConfigService(requests))
}

async function loadProvider(rootOverrides?: Partial<typeof root>) {
  const provider = createProvider(rootOverrides)
  await provider.config.load()
  return provider
}

const departments = (action: string) => ({ module: 'admin', resource: 'departments', action })

describe('UrlProvider', () => {
  describe('crud actions', () => {
    it.each([
      ['index', 'get', 'https://api.test:8000/departments'],
      ['count', 'get', 'https://api.test:8000/departments/count'],
      ['show', 'get', 'https://api.test:8000/departments/7'],
      ['create', 'post', 'https://api.test:8000/departments'],
      ['update', 'put', 'https://api.test:8000/departments/7'],
      ['remove', 'delete', 'https://api.test:8000/departments/7'],
    ])('%s -> %s %s', async (action, method, url) => {
      const provider = await loadProvider()

      expect(provider.getApiUri(departments(action), { id: 7 })).toMatchObject({ method, url })
    })
  })

  describe('path templates', () => {
    it('uses an action defined on the resource', async () => {
      const provider = await loadProvider()
      const action = { module: 'admin', resource: 'users', action: 'change_password' }

      expect(provider.getApiUri(action, { id: 3 })).toMatchObject({
        method: 'put',
        url: 'https://api.test:8000/users/3/change_password',
      })
    })

    it('resolves an action given as a string', async () => {
      const provider = await loadProvider()

      expect(provider.getApiUri('login')).toMatchObject({
        method: 'post',
        url: 'https://api.test:8000/auth/login',
      })
    })

    it('prefers crud_path of the module over the root one', async () => {
      const provider = await loadProvider()
      const action = { module: 'reports', resource: 'daily', action: 'show' }

      expect(provider.getApiUri(action, { id: 1 }).url).toBe('https://api.test:8000/reports/daily/1')
    })

    it('prefers crud_path of the resource over the module one', async () => {
      const provider = await loadProvider()
      const action = { module: 'reports', resource: 'archive', action: 'show' }

      expect(provider.getApiUri(action, { id: 1 }).url).toBe('https://api.test:8000/old/archive/1')
    })
  })

  describe('params', () => {
    it('returns only the params not used in the url', async () => {
      const provider = await loadProvider()

      const uri = provider.getApiUri(departments('update'), { id: 7, name: 'Carpentry' })

      expect(uri.params).toEqual({ name: 'Carpentry' })
    })

    it('does not modify the params it is given', async () => {
      const provider = await loadProvider()
      const params = { id: 7, name: 'Carpentry' }

      provider.getApiUri(departments('update'), params)

      expect(params).toEqual({ id: 7, name: 'Carpentry' })
    })

    it('does not carry params over to the next call', async () => {
      const provider = await loadProvider()

      provider.getApiUri(departments('show'), { id: 7 })

      expect(provider.getApiUri(departments('show'), { id: 8 }).url).toBe('https://api.test:8000/departments/8')
    })

    it('keeps id 0 in the url', async () => {
      const provider = await loadProvider()

      expect(provider.getApiUri(departments('show'), { id: 0 }).url).toBe('https://api.test:8000/departments/0')
    })

    it('does not let a param named like a template key change the url', async () => {
      const provider = await loadProvider()

      expect(provider.getApiUri(departments('index'), { resource: 'CEDAR' })).toMatchObject({
        url: 'https://api.test:8000/departments',
        params: { resource: 'CEDAR' },
      })
    })
  })

  describe('origin', () => {
    it.each([
      ['a number', 8000, 'https://api.test:8000/departments'],
      ['a string', '8000', 'https://api.test:8000/departments'],
      ['a string with a colon', ':8000', 'https://api.test:8000/departments'],
      ['empty', '', 'https://api.test/departments'],
    ])('accepts port as %s', async (_, port, url) => {
      const provider = await loadProvider({ port })

      expect(provider.getApiUri(departments('index')).url).toBe(url)
    })

    it('uses the page origin when from_base is set', async () => {
      const provider = await loadProvider({ from_base: 'true' })

      expect(provider.getApiUri(departments('index')).url).toBe(`${location.origin}/departments`)
    })
  })

  describe('request options', () => {
    it('reads them from the config', async () => {
      const provider = await loadProvider()

      expect(provider.getApiUri(departments('index')).options).toEqual({
        usecredentials: true,
        corsmode: 'same-origin',
      })
    })

    it('falls back to cors without credentials', async () => {
      const provider = await loadProvider({ credentials: undefined, corsmode: undefined })

      expect(provider.getApiUri(departments('index')).options).toEqual({
        usecredentials: false,
        corsmode: 'cors',
      })
    })
  })

  describe('errors', () => {
    it('throws before the config is loaded', () => {
      expect(() => createProvider().getApiUri(departments('index'))).toThrow('not loaded')
    })

    it('throws for an unknown module', async () => {
      const provider = await loadProvider()

      expect(() => provider.getApiUri({ module: 'nope', resource: 'x', action: 'index' }))
        .toThrow('url module nope not defined')
    })

    it('throws for an unknown resource', async () => {
      const provider = await loadProvider()

      expect(() => provider.getApiUri({ module: 'admin', resource: 'nope', action: 'index' }))
        .toThrow('url resource nope not defined')
    })

    it('throws for an unknown action', async () => {
      const provider = await loadProvider()

      expect(() => provider.getApiUri(departments('nope'))).toThrow(NullDependencyError)
    })

    it('throws when a param required by the url is missing', async () => {
      const provider = await loadProvider()

      expect(() => provider.getApiUri(departments('show'))).toThrow(NullDependencyError)
    })
  })
})
