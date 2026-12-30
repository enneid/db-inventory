import { Outlet, Route } from "react-router";
import { CrudScope } from "../../../components/crud-scope";
import { DepartmentCruds } from "../../../services/cruds/department-cruds";
import { DepartmentDraft } from "./draft";
import { DepartmentEdit } from "./edit";
import { DepartmentIndex } from "./index";
import { DepartmentShow } from "./show";

export const departmentRoutes = (
  <Route path="departments" element={<CrudScope key="departments" crud={DepartmentCruds}><Outlet /></CrudScope>}>
    <Route index element={<DepartmentIndex />} />
    <Route path="draft" element={<DepartmentDraft />} />
    <Route path=":id" element={<DepartmentShow />} />
    <Route path=":id/edit" element={<DepartmentEdit />} />
  </Route>
)
