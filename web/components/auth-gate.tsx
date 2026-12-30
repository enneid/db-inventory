import { ReactNode } from "react";
import { Spinner } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Login } from "../pages/login";
import { useService } from "../registry";
import { AuthService } from "../services/auth-service";
import { ErrorMessage } from "./error-message";

function useAuthGate() {
  const { data: user, isPending, isLoadingError, error, refetch } = useService(AuthService).useCurrentUser()
  return { user, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

// renders children only for a logged in user, and the login form for others; must be inside ConfigGate
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, isPending, error, retry } = useAuthGate()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not check the session</Trans></ErrorMessage>
  if (!user) return <Login />
  return children
}
