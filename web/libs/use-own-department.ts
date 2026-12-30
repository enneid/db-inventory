import { AuthService } from "app-services/auth-service";
import { useService } from "app-web/registry";
import { isAdmin } from "./roles";

// Department of the current user. Admins work with all departments, others only with their own.
export function useOwnDepartment() {
  const { data: user } = useService(AuthService).useCurrentUser()
  return {
    isAdmin: !!user && isAdmin(user),
    departmentId: user?.department_id ?? null,
    departmentCode: user?.department_code ?? null,
  }
}
