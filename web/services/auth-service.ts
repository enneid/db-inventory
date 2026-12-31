import { hashKey, Query, queryOptions, QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { singleton } from "tsyringe";
import { RequestError, RequestService } from "./request-service";
import { UrlProvider } from "./url-provider";

export interface CurrentUser {
  id: number
  username: string
  role: string
  department_id: number | null
  department_code: string | null
}

export interface Session extends CurrentUser {
  // seconds until the access token expires
  expires_in: number
}

export interface Credentials {
  username: string
  password: string
}

export interface PasswordChange {
  // needed only for your own password
  old_password?: string
  new_password: string
}

const SESSION_KEY = ["auth", "session"]

// part of the time of the token after which it is refreshed
const REFRESH_AFTER = 0.8
const RETRY_REFRESH_MS = 30_000

// AuthGate reacts by showing the login form
export async function endSession(client: QueryClient) {
  // a refresh that ends later would bring the session back
  await client.cancelQueries({ queryKey: SESSION_KEY })
  client.setQueryData(SESSION_KEY, null)
}

// Drops the data of the previous user. It is not done in endSession,
// because pages still on the screen would immediately fetch it again.
function startSession(client: QueryClient, session: Session) {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] != "auth" && queryKey[0] != "config" })
  client.setQueryData(SESSION_KEY, session)
}

const isUnauthorized = (error: unknown): error is RequestError => error instanceof RequestError && error.status == 401

// A 401 although somebody is logged in: usually the computer was asleep and the token was not refreshed in time.
//   1. A rejected request only refreshes the session.
//   2. Every refresh, also the one of the timer, loads the rejected queries again.
//   3. A query rejected again right after that ends the session, so there is no loop.
// A rejected mutation is not sent again: the user has to do it.
export function sessionRecovery(client: QueryClient) {
  // loaded again after a refresh and not answered yet
  const repeated = new WeakSet<Query<any, any, any, any>>()

  const refresh = () => {
    // otherwise the login form is on the screen already, e.g. the password was wrong
    if (!client.getQueryData(SESSION_KEY)) return
    // requests rejected at the same time share one refresh
    void client.refetchQueries({ queryKey: SESSION_KEY }, { cancelRefetch: false })
  }

  const repeatRejected = () => {
    const rejected = ({ state }: Query) => isUnauthorized(state.error)
    // the inactive ones are only marked as old, and load when a page needs them
    client.getQueryCache().findAll({ type: "active", predicate: rejected }).forEach((query) => repeated.add(query))
    void client.invalidateQueries({ predicate: rejected })
  }

  return {
    onQueryError(error: Error, query: Query<any, any, any, any>) {
      const wasRepeated = repeated.delete(query)
      if (!isUnauthorized(error)) return
      if (wasRepeated) void endSession(client)
      else refresh()
    },
    onQuerySuccess(data: unknown, query: Query<any, any, any, any>) {
      repeated.delete(query)
      if (data && query.queryHash == hashKey(SESSION_KEY)) repeatRejected()
    },
    onMutationError(error: Error) {
      if (isUnauthorized(error)) refresh()
    }
  }
}

// The tokens are in cookies managed by the API: the client never reads them.
// It is logged in when the API returns the current user.
@singleton()
export class AuthService {
  constructor(protected urls: UrlProvider, protected requests: RequestService) {}

  protected session() {
    return queryOptions({
      queryKey: SESSION_KEY,
      queryFn: ({signal}) => this.fetchRefresh(signal),
      staleTime: Infinity,
      refetchOnWindowFocus: false
    })
  }

  // Starts the session and refreshes it before the token expires. Only for AuthGate: each use has a timer of its own.
  // data is null when nobody is logged in
  useSession() {
    return useQuery({
      ...this.session(),
      refetchInterval: ({ state }) => {
        if (!state.data) return false
        return state.error ? RETRY_REFRESH_MS : state.data.expires_in * 1000 * REFRESH_AFTER
      },
      refetchIntervalInBackground: true,
      // timers stop when the computer is asleep, and the user may have changed in another tab
      refetchOnWindowFocus: "always"
    })
  }

  // only reads the session kept by AuthGate
  useCurrentUser() {
    return useQuery(this.session())
  }

  useLogin() {
    const client = useQueryClient()
    return useMutation({
      mutationFn: (credentials: Credentials) => this.fetchLogin(credentials),
      // a refresh that ends later would bring the previous session back
      onMutate: () => client.cancelQueries({ queryKey: SESSION_KEY }),
      onSuccess: (session) => startSession(client, session)
    })
  }

  fetchLogin(credentials: Credentials): Promise<Session> {
    return this.requests.fetch(this.urls.getApiUri("login", credentials))
  }

  useLogout() {
    const client = useQueryClient()
    return useMutation({
      mutationFn: () => this.fetchLogout(),
      onMutate: () => client.cancelQueries({ queryKey: SESSION_KEY }),
      onSuccess: () => endSession(client)
    })
  }

  async fetchLogout(): Promise<void> {
    await this.requests.fetch(this.urls.getApiUri("logout"))
  }

  // your own password, or as an admin the one of any user; the API answers 400 when old_password is wrong
  useChangePassword(userId: number) {
    return useMutation({
      mutationFn: (data: PasswordChange) => this.fetchChangePassword(userId, data)
    })
  }

  async fetchChangePassword(userId: number, data: PasswordChange): Promise<void> {
    const action = {module: "admin", resource: "users", action: "change_password"}
    await this.requests.fetch(this.urls.getApiUri(action, {...data, id: userId}))
  }

  // null when the session has expired and the user has to log in
  async fetchRefresh(signal?: AbortSignal): Promise<Session | null> {
    try {
      return await this.requests.fetch<Session>(this.urls.getApiUri("refresh"), {signal})
    } catch (error) {
      if (isUnauthorized(error)) return null
      throw error
    }
  }
}
