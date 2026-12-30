import { queryOptions, type QueryKey } from "@tanstack/react-query";
import { singleton } from 'tsyringe';
import { Exception } from "app-libs/exception";
import { QueryParams } from "app-libs/utils";
import type { UriParams } from "./url-provider";

// export function PostData(){
//     {
//         method: 'POST', // *GET, POST, PUT, DELETE, etc.
//         mode: 'cors', // no-cors, *cors, same-origin
//         cache: 'no-cache', // *default, no-cache, reload, force-cache, only-if-cached
//         credentials: 'same-origin', // include, *same-origin, omit
//         headers: {
//           'Content-Type': 'application/json'
//           // 'Content-Type': 'application/x-www-form-urlencoded',
//         },
//         redirect: 'follow', // manual, *follow, error
//         referrerPolicy: 'no-referrer', // no-referrer, *no-referrer-when-downgrade, origin, origin-when-cross-origin, same-origin, strict-origin, strict-origin-when-cross-origin, unsafe-url
//         body: JSON.stringify(data) // body data type must match "Content-Type" header
//       });
// }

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

    // Set by AuthService (which depends on this class). Resolves to false when the session has expired.
    refreshSession?: () => Promise<boolean>

    // plain request, used by query() and as mutationFn in useMutation
    // With refresh, a 401 from the API renews the session and the request is sent once more.
    async fetch<T = any>(uri: string|UriParams, init: RequestInit = {}, refresh = true): Promise<T>{
        let response = await this.send(uri, init)
        if(response.status == 401 && refresh && typeof uri != "string" && await this.refreshOnce()){
            response = await this.send(uri, init)
        }
        if(!response.ok){
            const body = await response.json().catch(() => null)
            throw new RequestError(response.status, body, `${response.status} ${response.statusText}`)
        }
        // Query does not accept undefined as data
        return response.status == 204 ? null : response.json()
    }

    protected send(uri: string|UriParams, init: RequestInit): Promise<Response>{
        const [url, conf] = this.prepareParams(uri, init)
        return fetch(url, conf)
    }

    private refreshing: Promise<boolean>|null = null

    // requests that fail at the same time share one refresh
    protected refreshOnce(): Promise<boolean>{
        return this.refreshing ??= Promise.resolve(this.refreshSession?.() ?? false)
            .finally(() => { this.refreshing = null })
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
