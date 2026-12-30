import { isAdmin } from "app-libs/roles";

// Who can do what, the same as in the API (app/routes/user_router.py).
// Both are checked with "users" in tests/fixtures/role_access.json.
export const userGuards = {
  index: isAdmin,
  get: isAdmin,
  create: isAdmin,
  update: isAdmin,
  // of another user; everyone changes their own on /profile
  change_password: isAdmin,
}
