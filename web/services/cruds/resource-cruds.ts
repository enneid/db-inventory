import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lifecycle, scoped } from "tsyringe";
import { UrlProvider } from "app-services/url-provider";
import { RequestService } from "app-services/request-service";
import { ResourceParams } from "app-services/resource-validator";
import { CrudBase, Id } from "./crud-base";

// only ACTIVE lets the amount change, only OBSOLETE can be deleted
export type ResourceStatus = "ACTIVE" | "OBSOLETE" | "LOCKED"

export interface ResourceModel {
  id: number
  code: string
  // built by the API: "TYPE#SOFTWOOD SPECIES#CEDAR"
  params: string
  amount: number
  department_id: number | null
  department_code: string | null
  description: string | null
  status: ResourceStatus
}

export interface NewResource {
  department_id: number
  amount: number
  params: ResourceParams
  description?: string | null
}

export type ResourceOperation = "push" | "pop" | "set"

export interface OperationData {
  amount: number
  message?: string
}

// "TYPE#SOFTWOOD SPECIES#CEDAR" -> [["TYPE", "SOFTWOOD"], ["SPECIES", "CEDAR"]]; values can contain spaces
export function parseParams(params: string): [name: string, value: string][] {
  return params.split(/ (?=[^ #]+#)/).map((part) => {
    const separator = part.indexOf("#")
    return [part.slice(0, separator), part.slice(separator + 1)]
  })
}

@scoped(Lifecycle.ContainerScoped)
export class ResourceCruds extends CrudBase<ResourceModel, NewResource> {
  module = "client"
  resouce = "resources"

  constructor(urls: UrlProvider, requests: RequestService){
    super(urls, requests)
  }

  // only description and status can be updated; the amount changes with useOperation
  fetchEdit(id: Id, signal?: AbortSignal): Promise<ResourceModel> {
    return this.fetchShow(id, signal)
  }

  async fetchDraft(): Promise<Partial<ResourceModel>> {
    return { amount: 0 }
  }

  // push adds, pop takes, set replaces the amount
  useOperation() {
    const client = useQueryClient()
    const invalidate = this.useInvalidate()
    return useMutation({
      mutationFn: ({id, operation, data}: {id: Id, operation: ResourceOperation, data: OperationData}) => this.fetchOperation(id, operation, data),
      // also after an error: it often means that somebody else has changed the amount
      onSettled: () => Promise.all([
        invalidate(),
        // each operation adds an entry
        client.invalidateQueries({queryKey: [this.module, "entries"]})
      ])
    })
  }

  fetchOperation(id: Id, operation: ResourceOperation, data: OperationData): Promise<ResourceModel> {
    return this.requests.fetch(this.uri(operation, {...data, id}))
  }
}
