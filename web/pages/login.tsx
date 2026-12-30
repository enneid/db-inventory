import { SubmitEvent } from "react";
import { Button, Field, Heading, Input, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { ErrorMessage } from "../components/error-message";
import { useService } from "../registry";
import { AuthService } from "../services/auth-service";
import { RequestError } from "../services/request-service";

function useLoginForm() {
  const { mutate, isPending, error } = useService(AuthService).useLogin()
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutate({ username: String(form.get("username")), password: String(form.get("password")) })
  }
  return { submit, isPending, error }
}

export function Login() {
  const { submit, isPending, error } = useLoginForm()
  return (
    <form onSubmit={submit}>
      <Stack gap="4" w="sm" maxW="full" p="6" borderWidth="1px" borderRadius="md" bg="bg.panel" color="fg">
        <Heading as="h1" size="xl"><Trans>Log in</Trans></Heading>
        <LoginError error={error} />
        <Field.Root required>
          <Field.Label><Trans>Username</Trans></Field.Label>
          <Input name="username" autoComplete="username" autoFocus />
        </Field.Root>
        <Field.Root required>
          <Field.Label><Trans>Password</Trans></Field.Label>
          <Input name="password" type="password" autoComplete="current-password" />
        </Field.Root>
        <Button type="submit" loading={isPending}><Trans>Log in</Trans></Button>
      </Stack>
    </form>
  )
}

function LoginError({ error }: { error: Error | null }) {
  if (!error) return null
  if (error instanceof RequestError && error.status == 401) {
    return <ErrorMessage><Trans>Incorrect username or password</Trans></ErrorMessage>
  }
  return <ErrorMessage error={error}><Trans>Could not log in</Trans></ErrorMessage>
}
