import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { setupI18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { container } from 'tsyringe'
import { describe, expect, it, vi } from 'vitest'
import { EntryHistory } from 'app-pages/entries'
import { AuthService } from 'app-services/auth-service'
import { EntryCruds, EntryModel } from 'app-services/cruds/entry-cruds'
import { Registry } from 'app-web/registry'

const ENTRY: EntryModel = {
  id: 1, resource_id: 5, resource_code: 'CA/GL', department_id: 1, department_code: 'CA', user_id: 7, username: 'JAN',
  operation: 'POP', amount: 3, message: 'for the table', created_at: '2026-01-02T12:30:00.5',
}

// the history of the resource 5 from the department 1
function open(user: { role: string, department_id: number | null }, entry: Partial<EntryModel> = {}) {
  const fetchIndex = vi.fn(async (_: Record<string, unknown>) => [{ ...ENTRY, ...entry }])
  const cruds = Object.assign(new EntryCruds(null, null), { fetchIndex, fetchCount: async () => 1 })
  const registry = container.createChildContainer()
  registry.registerInstance(AuthService, { useCurrentUser: () => ({ data: { id: 7, ...user } }) } as unknown as AuthService)
  registry.registerInstance(EntryCruds, cruds)
  render(
    <ChakraProvider value={defaultSystem}><I18nProvider i18n={setupI18n({ locale: 'en', messages: { en: {} } })}>
      <QueryClientProvider client={new QueryClient()}><Registry value={registry}><MemoryRouter>
        <EntryHistory params={{ resource_id: 5 }} hide={['resource']} source={() => 1} />
      </MemoryRouter></Registry></QueryClientProvider>
    </I18nProvider></ChakraProvider>
  )
  return fetchIndex
}

describe('EntryHistory', () => {
  it.each([
    ['ADMIN', null, {}, 'History'],
    ['SUPERVISOR', 1, { department_id: 1 }, 'History'],
    // the API gives them only their own entries
    ['SUPERVISOR', 2, { user_id: 7 }, 'My history'],
    ['USER', 1, { user_id: 7 }, 'My history'],
  ])('asks for what %s of the department %s can read', async (role, department_id, scope, title) => {
    const fetchIndex = open({ role, department_id })
    await screen.findByText('for the table')
    expect(fetchIndex.mock.calls[0][0]).toEqual({ resource_id: 5, ...scope, limit: 20, offset: 0 })
    expect(screen.getByRole('heading').textContent).toBe(title)
    // the same user in each row of their own entries
    expect(screen.queryByText('JAN') === null).toBe(title === 'My history')
  })

  it('shows the operation, the date in the local time and no hidden columns', async () => {
    open({ role: 'ADMIN', department_id: null })
    await screen.findByText('Taken')
    const local = new Intl.DateTimeFormat('en', { dateStyle: 'short', timeStyle: 'short' }).format(Date.UTC(2026, 0, 2, 12, 30))
    expect(screen.getByText((text) => text.replace(/\s/g, ' ') === local.replace(/\s/g, ' '))).toBeInTheDocument()
    expect(screen.queryByText('CA/GL')).toBeNull()
  })

  it('shows an unknown operation as it is', async () => {
    open({ role: 'ADMIN', department_id: null }, { operation: 'REPORT' })
    await waitFor(() => expect(screen.getByText('REPORT')).toBeInTheDocument())
  })
})
