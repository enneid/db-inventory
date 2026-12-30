import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { setupI18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { container } from 'tsyringe'
import { describe, expect, it } from 'vitest'
import { Guard, useCan } from 'app-components/guard'
import { isAdmin, isDepartmentUser, isSupervisor, RoleUser, userDepartment } from 'app-libs/roles'
import { AuthService } from 'app-services/auth-service'
import { Registry } from 'app-web/registry'

function Record({ departmentId }: { departmentId: number }) {
  const can = useCan(() => departmentId)
  return <>{can(isDepartmentUser) && <p>push</p>}{can(isSupervisor) && <p>set</p>}</>
}

function open(path: string, user: RoleUser | null) {
  const registry = container.createChildContainer()
  registry.registerInstance(AuthService, { useCurrentUser: () => ({ data: user }) } as unknown as AuthService)
  render(
    <ChakraProvider value={defaultSystem}><I18nProvider i18n={setupI18n({ locale: 'en', messages: { en: {} } })}>
      <Registry value={registry}><MemoryRouter initialEntries={[path]}><Routes>
        <Route path="admin" element={<Guard role={isAdmin} />}><Route path="users" element={<p>users</p>} /></Route>
        <Route element={<Guard role={isDepartmentUser} source={userDepartment} />}>
          <Route path="own" element={<Record departmentId={1} />} />
          <Route path="foreign" element={<Record departmentId={2} />} />
        </Route>
      </Routes></MemoryRouter></Registry>
    </I18nProvider></ChakraProvider>
  )
}

const shown = (text: string) => screen.queryByText(text) !== null
const admin = { role: 'ADMIN', department_id: null }
const supervisor = { role: 'SUPERVISOR', department_id: 1 }
const user = { role: 'USER', department_id: 1 }

describe('Guard', () => {
  it('lets the role in', () => {
    open('/admin/users', admin)
    expect(shown('users')).toBe(true)
  })

  it.each([supervisor, user, null])('shows a message instead of the page: %o', (current) => {
    open('/admin/users', current)
    expect(shown('users')).toBe(false)
    expect(shown('You do not have access to this page')).toBe(true)
  })

  it('does not let in a user without a department', () => {
    open('/own', { role: 'USER', department_id: null })
    expect(shown('You do not have access to this page')).toBe(true)
    expect(shown('push')).toBe(false)
  })
})

describe('useCan', () => {
  it.each([
    ['/own', admin, true, true],
    ['/own', supervisor, true, true],
    ['/own', user, true, false],
    ['/foreign', admin, true, true],
    ['/foreign', supervisor, false, false],
    ['/foreign', user, false, false],
  ])('%s %o: push %s, set %s', (path, current, push, set) => {
    open(path, current)
    expect([shown('push'), shown('set')]).toEqual([push, set])
  })
})
