import { ReactNode } from "react";
import { Spinner } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useService } from "app-web/registry";
import { ErrorMessage } from "./error-message";
import { FullPage } from "./full-page";
import { ConfigService } from "app-services/config-service";

function useConfigGate() {
  const config = useService(ConfigService)
  const { isPending, error, refetch } = useQuery({
    queryKey: ["config"],
    queryFn: () => config.load(),
    staleTime: Infinity,
    gcTime: Infinity,
  })
  return { isPending, error, retry: () => { void refetch() } }
}

// renders children only when the config is loaded; everything that builds API urls must be inside
export function ConfigGate({ children }: { children: ReactNode }) {
  const { isPending, error, retry } = useConfigGate()

  if (isPending) return <FullPage><Spinner /></FullPage>
  if (error) return <FullPage><ErrorMessage error={error} onRetry={retry}><Trans>Could not load the configuration</Trans></ErrorMessage></FullPage>
  return children
}
