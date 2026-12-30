import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { DepartmentModel } from "app-services/cruds/department-cruds";
import { DepartmentForm, DepartmentFormProps } from "./form";

function useDepartmentEditPage() {
  const { id } = useParams()
  const crud = useCrud<DepartmentModel>()
  const navigate = useNavigate()
  const { data: department, isPending, isLoadingError, error, refetch } = crud.useEdit(id)
  const update = crud.useUpdate()
  const form: DepartmentFormProps = {
    values: department,
    isSaving: update.isPending,
    error: update.error,
    onSave: (data) => update.mutate({ id, data }, { onSuccess: () => navigate(`../${id}`) }),
    cancelTo: `../${id}`,
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function DepartmentEditPage() {
  const { form, isPending, error, retry } = useDepartmentEditPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the department</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>Edit department</Trans></Heading>
      <DepartmentForm {...form} />
    </Stack>
  )
}
