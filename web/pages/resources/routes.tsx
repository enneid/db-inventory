import { Outlet, Route } from "react-router";
import { CrudScope } from "app-components/crud-scope";
import { Guard } from "app-components/guard";
import { userDepartment } from "app-libs/roles";
import { ResourceCruds } from "app-services/cruds/resource-cruds";
import { ResourceDraftPage } from "./draft-page";
import { ResourceEditPage } from "./edit-page";
import { resourceGuards } from "./guards";
import { ResourceIndexPage } from "./index-page";
import { ResourceShowPage } from "./show-page";

export const resourceRoutes = (
  <Route path="resources" element={<CrudScope key="resources" crud={ResourceCruds}><Outlet /></CrudScope>}>
    <Route element={<Guard role={resourceGuards.index} source={userDepartment} />}>
      <Route index element={<ResourceIndexPage />} />
      <Route path=":id" element={<ResourceShowPage />} />
    </Route>
    <Route element={<Guard role={resourceGuards.create} source={userDepartment} />}>
      <Route path="draft" element={<ResourceDraftPage />} />
    </Route>
    <Route element={<Guard role={resourceGuards.update} source={userDepartment} />}>
      <Route path=":id/edit" element={<ResourceEditPage />} />
    </Route>
  </Route>
)
