import { isDepartmentUser, isSupervisor } from "app-libs/roles";

// Who can do what, the same as in the API (app/routes/resource_router.py).
// Both are checked with "resources" in tests/fixtures/role_access.json.
export const resourceGuards = {
  index: isDepartmentUser,
  get: isDepartmentUser,
  create: isSupervisor,
  update: isSupervisor,
  delete: isSupervisor,
  push: isDepartmentUser,
  pop: isDepartmentUser,
  set: isSupervisor,
}
