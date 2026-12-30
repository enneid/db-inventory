import { Route } from "react-router";
import { UserIndex } from "./index";

export const userRoutes = (
  <Route path="users">
    <Route index element={<UserIndex />} />
  </Route>
)
