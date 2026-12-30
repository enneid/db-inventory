// The same roles as in the API (app/roles.py). Change them together: both run the cases from
// tests/fixtures/role_access.json. Here they only decide what to show, the API decides what is allowed.
export interface RoleUser {
  role: string
  department_id: number | null
}

export type RoleCheck = (user: RoleUser, departmentId?: number | null) => boolean

const isOwnDepartment: RoleCheck = (user, departmentId) => departmentId != null && user.department_id === departmentId

// each role also admits everyone from the role above
export const isAdmin: RoleCheck = (user) => user.role === "ADMIN"

export const isSupervisor: RoleCheck = (user, departmentId) =>
  isAdmin(user) || (user.role === "SUPERVISOR" && isOwnDepartment(user, departmentId))

export const isDepartmentUser: RoleCheck = (user, departmentId) =>
  isSupervisor(user, departmentId) || (user.role === "USER" && isOwnDepartment(user, departmentId))

// Where the department to check comes from, like the source of require_guard in the API.
export type DepartmentSource = (user: RoleUser) => number | null

export const noDepartment: DepartmentSource = () => null
export const userDepartment: DepartmentSource = (user) => user.department_id
