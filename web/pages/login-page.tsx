import { Box, Button, Heading, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormText } from "app-components/form";
import { FullPage } from "app-components/full-page";
import { useService } from "app-web/registry";
import { AuthService, Credentials } from "app-services/auth-service";
import { RequestError } from "app-services/request-service";

function useLoginForm() {
  const { mutate, isPending, error } = useService(AuthService).useLogin()
  const submit = (credentials: Credentials) => mutate(credentials)
  return { submit, isPending, error }
}

export function LoginPage() {
  const { submit, isPending, error } = useLoginForm()
  return (
    <FullPage>
      <Box w="full" maxW="sm" p="6" borderWidth="1px" borderRadius="md">
        <Form onSubmit={submit}>
          <Stack gap="4">
            <Heading as="h1" size="xl"><Trans>Log in</Trans></Heading>
            <LoginError error={error} />
            <FormText required name="username" label={<Trans>Username</Trans>} autoComplete="username" autoFocus />
            <FormText required name="password" label={<Trans>Password</Trans>} type="password" autoComplete="current-password" />
            <Button type="submit" loading={isPending}><Trans>Log in</Trans></Button>
          </Stack>
        </Form>
      </Box>
    </FullPage>
  )
}

function LoginError({ error }: { error: Error | null }) {
  if (!error) return null
  if (error instanceof RequestError && error.status == 401) {
    return <ErrorMessage><Trans>Incorrect username or password</Trans></ErrorMessage>
  }
  return <ErrorMessage error={error}><Trans>Could not log in</Trans></ErrorMessage>
}
