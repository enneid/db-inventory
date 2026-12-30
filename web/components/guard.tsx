import { Trans } from "@lingui/react/macro";
import { Outlet } from "react-router";
import { DepartmentSource, noDepartment, RoleCheck } from "app-libs/roles";
import { AuthService } from "app-services/auth-service";
import { useService } from "app-web/registry";
import { ErrorMessage } from "./error-message";

// For single actions on a page, checked in one department:
//   const can = useCan(() => resource.department_id)
//   can(resourceGuards.set)
export function useCan(source: DepartmentSource = noDepartment) {
  const { data: user } = useService(AuthService).useCurrentUser()
  return (role: RoleCheck) => !!user && role(user, source(user))
}

interface GuardProps {
  role: RoleCheck
  source?: DepartmentSource
}

// Element of a <Route> that lets only some users into the routes inside:
//   <Route element={<Guard role={isAdmin} />}>...</Route>
// The department of a record is not known before it is loaded, so the page checks it with useCan.
export function Guard({ role, source }: GuardProps) {
  const can = useCan(source)

  if (!can(role)) return <Forbidden />
  return <Outlet />
}

function Forbidden() {
  return <ErrorMessage><Trans>You do not have access to this page</Trans></ErrorMessage>
}
