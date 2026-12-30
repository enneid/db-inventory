import { Outlet, Route } from "react-router";
import { CrudScope } from "app-components/crud-scope";
import { Guard } from "app-components/guard";
import { UserCruds } from "app-services/cruds/user-cruds";
import { UserDraftPage } from "./draft-page";
import { UserEditPage } from "./edit-page";
import { userGuards } from "./guards";
import { UserIndexPage } from "./index-page";
import { UserPasswordPage } from "./password-page";
import { UserShowPage } from "./show-page";

export const userRoutes = (
  <Route path="users" element={<CrudScope key="users" crud={UserCruds}><Outlet /></CrudScope>}>
    <Route element={<Guard role={userGuards.index} />}>
      <Route index element={<UserIndexPage />} />
      <Route path=":id" element={<UserShowPage />} />
    </Route>
    <Route element={<Guard role={userGuards.create} />}>
      <Route path="draft" element={<UserDraftPage />} />
    </Route>
    <Route element={<Guard role={userGuards.update} />}>
      <Route path=":id/edit" element={<UserEditPage />} />
    </Route>
    <Route element={<Guard role={userGuards.change_password} />}>
      <Route path=":id/password" element={<UserPasswordPage />} />
    </Route>
  </Route>
)
