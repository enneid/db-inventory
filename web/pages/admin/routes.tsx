import { Route } from "react-router";
import { departmentRoutes } from "./departments/routes";
import { userRoutes } from "./users/routes";

export const adminRoutes = (
  <Route path="admin">
    {departmentRoutes}
    {userRoutes}
  </Route>
)
