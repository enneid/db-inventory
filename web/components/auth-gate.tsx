import { ReactNode } from "react";
import { Spinner } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { LoginPage } from "app-pages/login-page";
import { useService } from "app-web/registry";
import { AuthService } from "app-services/auth-service";
import { ErrorMessage } from "./error-message";
import { FullPage } from "./full-page";

function useAuthGate() {
  const { data: user, isPending, isLoadingError, error, refetch } = useService(AuthService).useSession()
  return { user, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

// Keeps the session refreshed. Renders children only for a logged in user, and the login form for others; must be inside ConfigGate
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, isPending, error, retry } = useAuthGate()

  if (isPending) return <FullPage><Spinner /></FullPage>
  if (error) return <FullPage><ErrorMessage error={error} onRetry={retry}><Trans>Could not check the session</Trans></ErrorMessage></FullPage>
  if (!user) return <LoginPage />
  return children
}
