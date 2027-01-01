import { describe, expect, it, vi } from 'vitest'
import { DepartmentCruds } from 'app-services/cruds/department-cruds'
import { RequestError, RequestService } from 'app-services/request-service'
import { UrlProvider } from 'app-services/url-provider'

const saved = { id: 5, code: 'CA', name: 'CARPENTRY', definitions: { types: [{ code: 'GL', name: 'glue' }] } }

function fetchEdit(fetchDefinitions: () => unknown) {
  const urls = { getApiUri: ({ action }: { action: string }) => action } as unknown as UrlProvider
  const requests = { fetch: vi.fn(async (action: string) => action === 'definitions' ? fetchDefinitions() : saved) } as unknown as RequestService
  return new DepartmentCruds(urls, requests).fetchEdit(5)
}

describe('department for the form', () => {
  it('has complete definitions', async () => {
    const complete = { types: [{ code: 'GL', name: 'glue', required: [] }], parameters: {} }
    expect(await fetchEdit(() => complete)).toEqual({ ...saved, definitions: complete })
  })

  it('has null for definitions that can not be read', async () => {
    expect(await fetchEdit(() => { throw new RequestError(409, null, '409 Conflict') })).toEqual({ ...saved, definitions: null })
  })

  it('is not loaded after any other error', async () => {
    await expect(fetchEdit(() => { throw new RequestError(500, null, '500 Internal Server Error') })).rejects.toThrow('500')
  })
})
