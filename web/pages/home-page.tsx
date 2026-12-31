import { Navigate } from "react-router";
import { useCan } from "app-components/guard";
import { userDepartment } from "app-libs/roles";
import { resourceGuards } from "app-pages/resources";

// There is no page of its own: it opens the first one the user has access to.
export function HomePage() {
  const can = useCan(userDepartment)
  return <Navigate to={can(resourceGuards.index) ? "/resources" : "/entries"} replace />
}
