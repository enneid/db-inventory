import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { UserModel } from "app-services/cruds/user-cruds";
import { UserForm, UserFormProps } from "./form";

function useUserEditPage() {
  const { id } = useParams()
  const crud = useCrud<UserModel>()
  const navigate = useNavigate()
  const { data: user, isPending, isLoadingError, error, refetch } = crud.useEdit(id)
  const update = crud.useUpdate()
  const form: UserFormProps = {
    values: user,
    isSaving: update.isPending,
    error: update.error,
    onSave: (data) => update.mutate({ id, data }, { onSuccess: () => navigate(`../${id}`) }),
    cancelTo: `../${id}`,
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function UserEditPage() {
  const { form, isPending, error, retry } = useUserEditPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the user</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>Edit user</Trans></Heading>
      <UserForm {...form} />
    </Stack>
  )
}
