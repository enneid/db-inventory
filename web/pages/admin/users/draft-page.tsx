import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { UserModel } from "app-services/cruds/user-cruds";
import { UserForm, UserFormProps } from "./form";

function useUserDraftPage() {
  const crud = useCrud<UserModel>()
  const navigate = useNavigate()
  const { data: draft, isPending, isLoadingError, error, refetch } = crud.useDraft()
  const create = crud.useCreate()
  const form: UserFormProps = {
    values: draft,
    isSaving: create.isPending,
    error: create.error,
    onSave: (values) => create.mutate({ jsondata: draft.jsondata, ...values }, { onSuccess: ({ id }) => navigate(`../${id}`) }),
    cancelTo: "..",
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function UserDraftPage() {
  const { form, isPending, error, retry } = useUserDraftPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not prepare a new user</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>New user</Trans></Heading>
      <UserForm {...form} withPassword />
    </Stack>
  )
}
