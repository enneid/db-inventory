import { useCan } from "app-components/guard";
import { DepartmentSource, isAdmin, userDepartment } from "app-libs/roles";
import { AuthService } from "app-services/auth-service";
import { useService } from "app-web/registry";
import { entryGuards } from "./guards";

// The filter without which the API rejects the request: admins read everything,
// supervisors the department from source, others only their own entries.
export function useEntryScope(source: DepartmentSource = userDepartment) {
  const { data: user } = useService(AuthService).useCurrentUser()
  const can = useCan(source)

  if (can(isAdmin)) return { isOwn: false, params: {} }
  if (can(entryGuards.index)) return { isOwn: false, params: { department_id: source(user) } }
  return { isOwn: true, params: { user_id: user.id } }
}
