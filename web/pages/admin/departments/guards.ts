import { isAdmin } from "app-libs/roles";

// Who can do what, the same as in the API (app/routes/department_router.py).
// Both are checked with "departments" in tests/fixtures/role_access.json.
export const departmentGuards = {
  index: isAdmin,
  get: isAdmin,
  create: isAdmin,
  update: isAdmin,
}
