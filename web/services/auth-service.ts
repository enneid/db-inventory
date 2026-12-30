import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export interface Credentials {
  username: string
  password: string
}

const CURRENT_USER_KEY = ["auth", "user"]

// AuthGate reacts by showing the login form
export function endSession(client: QueryClient) {
  client.setQueryData(CURRENT_USER_KEY, null)
}

// Drops the data of the previous user. It is not done in endSession,
// because pages still on the screen would immediately fetch it again.
function startSession(client: QueryClient, user: CurrentUser) {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] != "auth" && queryKey[0] != "config" })
  client.setQueryData(CURRENT_USER_KEY, user)
}

// The tokens are in cookies managed by the API: the client never reads them.
// It is logged in when the API returns the current user.
@singleton()
export class AuthService {
  constructor(protected urls: UrlProvider, protected requests: RequestService) {
    requests.refreshSession = () => this.fetchRefresh()
  }

  // data is null when nobody is logged in
  useCurrentUser() {
    return useQuery({
      queryKey: CURRENT_USER_KEY,
      queryFn: ({signal}) => this.fetchCurrentUser(signal),
      staleTime: Infinity,
      // the user may have changed in another tab
      refetchOnWindowFocus: "always"
    })
  }

  async fetchCurrentUser(signal?: AbortSignal): Promise<CurrentUser | null> {
    try {
      return await this.requests.fetch<CurrentUser>(this.urls.getApiUri("me"), {signal})
    } catch (error) {
      if (error instanceof RequestError && error.status == 401) return null
      throw error
    }
  }

  useLogin() {
    const client = useQueryClient()
    return useMutation({
      mutationFn: (credentials: Credentials) => this.fetchLogin(credentials),
      onSuccess: (user) => startSession(client, user)
    })
  }

  fetchLogin(credentials: Credentials): Promise<CurrentUser> {
    return this.requests.fetch(this.urls.getApiUri("login", credentials), {}, false)
  }

  useLogout() {
    const client = useQueryClient()
    return useMutation({
      mutationFn: () => this.fetchLogout(),
      onSuccess: () => endSession(client)
    })
  }

  async fetchLogout(): Promise<void> {
    await this.requests.fetch(this.urls.getApiUri("logout"), {}, false)
  }

  // false when the session has expired and the user has to log in
  async fetchRefresh(): Promise<boolean> {
    try {
      await this.requests.fetch(this.urls.getApiUri("refresh"), {}, false)
      return true
    } catch (error) {
      if (error instanceof RequestError && error.status == 401) return false
      throw error
    }
  }
}
