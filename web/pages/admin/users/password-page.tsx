import { Button, Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { PasswordForm } from "app-components/password-form";
import { UserModel } from "app-services/cruds/user-cruds";

function useUserPasswordPage() {
  const { id } = useParams()
  const { data: user, isPending, isLoadingError, error, refetch } = useCrud<UserModel>().useShow(id)
  return { user, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function UserPasswordPage() {
  const { user, isPending, error, retry } = useUserPasswordPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the user</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>Change password: {user.username}</Trans></Heading>
      <PasswordForm userId={user.id} />
      <Button asChild size="sm" variant="outline" alignSelf="flex-start"><Link to={`../${user.id}`}><Trans>Back to the user</Trans></Link></Button>
    </Stack>
  )
}
