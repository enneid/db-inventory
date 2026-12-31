import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { sessionRecovery } from "./services/auth-service";
import { RequestError } from "./services/request-service";

const isClientError = (error: Error) => error instanceof RequestError && error.status >= 400 && error.status < 500

export const queryClient = new QueryClient({
  // AuthGate refreshes the session in time, so a 401 is an exception
  queryCache: new QueryCache({
    onError: (error, query) => recovery.onQueryError(error, query),
    onSuccess: (data, query) => recovery.onQuerySuccess(data, query)
  }),
  mutationCache: new MutationCache({ onError: (error) => recovery.onMutationError(error) }),
  defaultOptions: {
    queries: {
      // repeating a request rejected with 4xx gives the same answer
      retry: (failures, error) => !isClientError(error) && failures < 3
    }
  }
})

const recovery = sessionRecovery(queryClient)
