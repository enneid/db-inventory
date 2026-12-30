import { describe, expect, it } from 'vitest'
import fixture from 'app-fixtures/role_access.json'
import { isAdmin, isDepartmentUser, isSupervisor, RoleCheck } from 'app-libs/roles'
import { departmentGuards } from 'app-pages/admin/departments'
import { userGuards } from 'app-pages/admin/users'
import { entryGuards } from 'app-pages/entries'
import { resourceGuards } from 'app-pages/resources'

interface RoleCase {
  role: string
  user: [string, number | null]
  department_id: number | null
  allowed: boolean
}

// The API runs the same cases: tests/test_guards.py
const ROLES: Record<string, RoleCheck> = { admin: isAdmin, supervisor: isSupervisor, department_user: isDepartmentUser }

describe('roles', () => {
  it.each(fixture.roles as unknown as RoleCase[])('$role: $user in department $department_id: $allowed', ({ role, user, department_id, allowed }) => {
    expect(ROLES[role]({ role: user[0], department_id: user[1] }, department_id)).toBe(allowed)
  })

  it.each([
    ['resources', resourceGuards, fixture.resources],
    ['departments', departmentGuards, fixture.departments],
    ['users', userGuards, fixture.users],
    ['entries', entryGuards, fixture.entries],
  ])('guards of %s are the same as in the API', (_, guards, expected) => {
    expect(guards).toEqual(Object.fromEntries(Object.entries(expected).map(([action, role]) => [action, ROLES[role]])))
  })
})
