import { ReactNode } from "react";
import { Spinner } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useService } from "../registry";
import { ErrorMessage } from "./error-message";
import { ConfigService } from "../services/config-service";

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

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the configuration</Trans></ErrorMessage>
  return children
}
