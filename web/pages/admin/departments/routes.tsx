import { Outlet, Route } from "react-router";
import { CrudScope } from "app-components/crud-scope";
import { Guard } from "app-components/guard";
import { DepartmentCruds } from "app-services/cruds/department-cruds";
import { DepartmentDraftPage } from "./draft-page";
import { DepartmentEditPage } from "./edit-page";
import { departmentGuards } from "./guards";
import { DepartmentIndexPage } from "./index-page";
import { DepartmentShowPage } from "./show-page";

export const departmentRoutes = (
  <Route path="departments" element={<CrudScope key="departments" crud={DepartmentCruds}><Outlet /></CrudScope>}>
    <Route element={<Guard role={departmentGuards.index} />}>
      <Route index element={<DepartmentIndexPage />} />
      <Route path=":id" element={<DepartmentShowPage />} />
    </Route>
    <Route element={<Guard role={departmentGuards.create} />}>
      <Route path="draft" element={<DepartmentDraftPage />} />
    </Route>
    <Route element={<Guard role={departmentGuards.update} />}>
      <Route path=":id/edit" element={<DepartmentEditPage />} />
    </Route>
  </Route>
)
