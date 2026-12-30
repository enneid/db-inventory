import { isSupervisor } from "app-libs/roles";

// Who can do what, the same as in the API (app/routes/entry_router.py), checked with "entries" in tests/fixtures/role_access.json.
// Everybody else reads only their own entries: see useEntryScope.
export const entryGuards = {
  index: isSupervisor,
}
