import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-services/url-provider";
import { RequestService } from "app-services/request-service";
import { CrudBase, Id } from "./crud-base";

// the same as UserRole in the API (app/schemes/fields.py)
export const USER_ROLES = ["ADMIN", "SUPERVISOR", "USER"]

export interface UserModel {
  id: number
  username: string
  role: string
  jsondata: Record<string, any>
  department_id?: number | null
  // read only
  department_code?: string | null
  // only sent when creating, never returned
  password?: string
}

@scoped(Lifecycle.ContainerScoped)
export class UserCruds extends CrudBase<UserModel> {
  module = "admin"
  resouce = "users"

  constructor(urls: UrlProvider, requests: RequestService){
    super(urls, requests)
  }

  fetchEdit(id: Id, signal?: AbortSignal): Promise<UserModel> {
    return this.fetchShow(id, signal)
  }

  async fetchDraft(): Promise<Partial<UserModel>> {
    return { role: "USER", jsondata: {} }
  }
}
