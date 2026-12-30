import { useQuery } from "@tanstack/react-query";
import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-services/url-provider";
import { RequestService } from "app-services/request-service";
import { DepartmentDefinitions } from "app-services/resource-validator";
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

  // types and parameters of resources; waits until the department is known
  useDefinitions(id?: Id | null) {
    return useQuery({
      queryKey: this.queryKey("definitions", id),
      queryFn: ({signal}) => this.fetchDefinitions(id, signal),
      enabled: id != null
    })
  }

  fetchDefinitions(id: Id, signal?: AbortSignal): Promise<DepartmentDefinitions> {
    return this.requests.fetch(this.uri("definitions", {id}), {signal})
  }
}
