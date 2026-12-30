import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { endSession } from "./services/auth-service";
import { RequestError } from "./services/request-service";

const isClientError = (error: Error) => error instanceof RequestError && error.status >= 400 && error.status < 500

// 401 gets here only when refreshing the session has failed too
function onError(error: Error) {
  if (error instanceof RequestError && error.status == 401) endSession(queryClient)
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      // repeating a request rejected with 4xx gives the same answer
      retry: (failures, error) => !isClientError(error) && failures < 3
    }
  }
})
