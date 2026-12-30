import { ReactNode } from "react";
import { Alert, Button } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";

interface ErrorMessageProps {
  // what failed, already translated
  children: ReactNode
  // adds the details
  error?: Error
  onRetry?: () => void
}

export function ErrorMessage({ children, error, onRetry }: ErrorMessageProps) {
  return (
    <Alert.Root status="error" role="alert">
      <Alert.Indicator />
      <Alert.Title flex="1">{children}{error && `: ${error.message}`}</Alert.Title>
      {onRetry && <Button size="xs" variant="outline" onClick={onRetry}><Trans>Try again</Trans></Button>}
    </Alert.Root>
  )
}
