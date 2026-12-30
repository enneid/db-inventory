import { Route } from "react-router";
import { departmentRoutes } from "./departments";
import { userRoutes } from "./users";

// each module guards its own routes
export const adminRoutes = (
  <Route path="admin">
    {departmentRoutes}
    {userRoutes}
  </Route>
)
