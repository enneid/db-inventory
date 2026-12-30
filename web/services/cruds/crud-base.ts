import { Disposable, InjectionToken } from "tsyringe";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UrlProvider } from "app-services/url-provider";
import { RequestService } from "app-services/request-service";

export type Id = number | string;

// C: data of a new record, when it differs from the record itself
export abstract class CrudBase<T extends { id: Id }, C = Omit<T, "id">> implements Disposable {
  resouce: string;
  module: string
  constructor(protected urls: UrlProvider, protected requests: RequestService){

  }

  // use* are hooks: call them only at the top level of a component or another hook.
  // fetch* are plain requests and can be called anywhere.

  // the API gives 100 records without limit, and all of them with limit: -1
  useIndex(params: Record<string, unknown> = {}) {
    return useQuery({
      queryKey: this.queryKey("index", params),
      queryFn: ({signal}) => this.fetchIndex(params, signal),
      refetchInterval: 10_000,
      // the old page stays on the screen until the new one is loaded
      placeholderData: keepPreviousData
    })
  }

  fetchIndex(params?: Record<string, unknown>, signal?: AbortSignal): Promise<T[]> {
    return this.requests.fetch(this.uri("index", params), {signal})
  }

  useCount(params: Record<string, unknown> = {}) {
    return useQuery({
      queryKey: this.queryKey("count", params),
      queryFn: ({signal}) => this.fetchCount(params, signal),
      refetchInterval: 10_000,
      placeholderData: keepPreviousData
    })
  }

  fetchCount(params?: Record<string, unknown>, signal?: AbortSignal): Promise<number> {
    return this.requests.fetch(this.uri("count", params), {signal})
  }

  useShow(id: Id) {
    return useQuery({
      queryKey: this.queryKey("show", id),
      queryFn: ({signal}) => this.fetchShow(id, signal)
    })
  }

  fetchShow(id: Id, signal?: AbortSignal): Promise<T> {
    return this.requests.fetch(this.uri("show", {id}), {signal})
  }

  // record prepared for the edit form
  useEdit(id: Id) {
    return useQuery({
      queryKey: this.queryKey("edit", id),
      queryFn: ({signal}) => this.fetchEdit(id, signal),
      // forms read the values once, so they must not start with old ones from the cache
      gcTime: 0
    })
  }

  abstract fetchEdit(id: Id, signal?: AbortSignal): Promise<T>;

  // initial values for the "new record" form
  useDraft() {
    return useQuery({
      queryKey: this.queryKey("draft"),
      queryFn: ({signal}) => this.fetchDraft(signal),
      gcTime: 0
    })
  }

  abstract fetchDraft(signal?: AbortSignal): Promise<Partial<T>>;

  useCreate() {
    const invalidate = this.useInvalidate()
    return useMutation({
      mutationFn: (data: C) => this.fetchCreate(data),
      onSuccess: invalidate
    })
  }

  fetchCreate(data: C): Promise<T> {
    return this.requests.fetch(this.uri("create", data))
  }

  useUpdate() {
    const invalidate = this.useInvalidate()
    return useMutation({
      mutationFn: ({id, data}: {id: Id, data: Partial<T>}) => this.fetchUpdate(id, data),
      onSuccess: invalidate
    })
  }

  fetchUpdate(id: Id, data: Partial<T>): Promise<T> {
    return this.requests.fetch(this.uri("update", {...data, id}))
  }

  useRemove() {
    const invalidate = this.useInvalidate()
    return useMutation({
      mutationFn: (id: Id) => this.fetchRemove(id),
      // not awaited: the page of the deleted record would wait for its 404 before leaving
      onSuccess: () => { void invalidate() }
    })
  }

  async fetchRemove(id: Id): Promise<void> {
    await this.requests.fetch(this.uri("remove", {id}))
  }

  // after a change every query of this resource is out of date
  protected useInvalidate() {
    const client = useQueryClient()
    return () => client.invalidateQueries({queryKey: this.queryKey()})
  }

  protected queryKey(...key: unknown[]) {
    return [this.module, this.resouce, ...key]
  }

  protected uri(action: string, params?: Object) {
    return this.urls.getApiUri({module: this.module, resource: this.resouce, action}, params)
  }

  // called by the container of the route (CrudScope) when the user leaves it
  dispose(): void {}
}


export const CRUD: InjectionToken<CrudBase<any, any>> = Symbol("crud")