import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-web/services/url-provider";
import { RequestService } from "app-web/services/request-service";
import { CrudBase, Id } from "./crud-base";

export interface DepartmentModel {
  id: number
  name: string
  code: string
  definitions?: Record<string, any>
}

@scoped(Lifecycle.ContainerScoped)
export class DepartmentCruds extends CrudBase<DepartmentModel> {
  module = "admin"
  resouce = "departments"

  constructor(urls: UrlProvider, requests: RequestService){
    super(urls, requests)
  }

  fetchEdit(id: Id, signal?: AbortSignal): Promise<DepartmentModel> {
    return this.fetchShow(id, signal)
  }

  async fetchDraft(): Promise<Partial<DepartmentModel>> {
    return {}
  }
}
