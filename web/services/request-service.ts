import { queryOptions, type QueryKey } from "@tanstack/react-query";
import { singleton } from 'tsyringe';
import { Exception } from "app-libs/exception";
import { QueryParams } from "app-libs/utils";
import type { UriParams } from "./url-provider";


// response with a status other than 2xx; body is the parsed json, if there was any
export class RequestError extends Exception {
    constructor(public status: number, public body: any, message: string){
        super(message)
    }
}

@singleton()
export class RequestService {

    // options for useQuery / queryClient.fetchQuery
    query<T = any>(uri: string|UriParams, queryKey: QueryKey = this.queryKey(uri)){
        return queryOptions({
            queryKey,
            queryFn: ({signal}) => this.fetch<T>(uri, {signal})
        })
    }

    // plain request, used by query() and as mutationFn in useMutation
    async fetch<T = any>(uri: string|UriParams, init: RequestInit = {}): Promise<T>{
        const response = await fetch(...this.prepareParams(uri, init))
        if(!response.ok){
            const body = await response.json().catch(() => null)
            throw new RequestError(response.status, body, `${response.status} ${response.statusText}`)
        }
        // Query does not accept undefined as data
        return response.status == 204 ? null : response.json()
    }

    protected queryKey(uri: string|UriParams): QueryKey{
        return typeof uri == "string" ? [uri] : [uri.url, uri.params]
    }

    protected prepareParams(uri: string|UriParams, init: RequestInit): [string, RequestInit]{
        if(typeof uri == "string") return [uri, init]

        const conf: RequestInit = {
            ...init,
            // upper case, because fetch does not normalize "patch"
            method: uri.method.toUpperCase(),
            credentials: uri.options.usecredentials ? "include" : "omit",
            mode: uri.options.corsmode || "cors",
            redirect: "follow"
        }
        if(conf.method == "GET"){
            const params = QueryParams(uri.params)
            return [params ? `${uri.url}?${params}` : uri.url, conf]
        }
        conf.headers = {'Content-Type': 'application/json', ...init.headers}
        conf.body = JSON.stringify(uri.params)
        return [uri.url, conf]
    }
}
