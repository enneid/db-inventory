import { useQuery } from "@tanstack/react-query";
import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-services/url-provider";
import { RequestError, RequestService } from "app-services/request-service";
import { DepartmentDefinitions } from "app-services/resource-validator";
import { CrudBase, Id } from "./crud-base";

export interface DepartmentModel {
  id: number
  name: string
  code: string
  // As they were saved, so optional fields can be missing. Complete only from fetchEdit and fetchDefinitions.
  // null from fetchEdit: they can not be read.
  definitions?: DepartmentDefinitions | null
}

@scoped(Lifecycle.ContainerScoped)
export class DepartmentCruds extends CrudBase<DepartmentModel> {
  module = "admin"
  resouce = "departments"

  constructor(urls: UrlProvider, requests: RequestService){
    super(urls, requests)
  }

  // with complete definitions, for the form
  async fetchEdit(id: Id, signal?: AbortSignal): Promise<DepartmentModel> {
    const [department, definitions] = await Promise.all([this.fetchShow(id, signal), this.fetchReadableDefinitions(id, signal)])
    return { ...department, definitions }
  }

  // Old definitions can have a wrong shape (409). The rest of the department can be edited without them.
  protected async fetchReadableDefinitions(id: Id, signal?: AbortSignal): Promise<DepartmentDefinitions | null> {
    try {
      return await this.fetchDefinitions(id, signal)
    } catch (error) {
      if (error instanceof RequestError && error.status === 409) return null
      throw error
    }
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
