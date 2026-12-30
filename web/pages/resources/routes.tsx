import { Route } from "react-router";
import { ResourceIndex } from "./index";

export const resourceRoutes = (
  <Route path="resources">
    <Route index element={<ResourceIndex />} />
  </Route>
)
