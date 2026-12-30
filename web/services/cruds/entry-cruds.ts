import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-services/url-provider";
import { RequestService } from "app-services/request-service";
import { CrudBase } from "./crud-base";

// One operation on a resource. The codes and username stay also after the resource, department or user is deleted.
export interface EntryModel {
  id: number
  resource_id: number | null
  resource_code: string
  department_id: number | null
  department_code: string
  user_id: number | null
  username: string
  operation: string
  amount: number
  message: string
  // UTC without a time zone
  created_at: string
}

@scoped(Lifecycle.ContainerScoped)
export class EntryCruds extends CrudBase<EntryModel> {
  module = "client"
  resouce = "entries"

  constructor(urls: UrlProvider, requests: RequestService){
    super(urls, requests)
  }

  // entries are the audit log: the API writes them on its own
  fetchEdit(): Promise<EntryModel> {
    throw new Error("entries can not be changed")
  }

  fetchDraft(): Promise<Partial<EntryModel>> {
    throw new Error("entries can not be created")
  }
}
