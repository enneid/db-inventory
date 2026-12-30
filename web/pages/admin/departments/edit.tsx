import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate, useParams } from "react-router";
import { useCrud } from "../../../components/crud-scope";
import { ErrorMessage } from "../../../components/error-message";
import { DepartmentModel } from "../../../services/cruds/department-cruds";
import { DepartmentForm, DepartmentFormProps } from "./form";

function useDepartmentEdit() {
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

export function DepartmentEdit() {
  const { form, isPending, error, retry } = useDepartmentEdit()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the department</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>Edit department</Trans></Heading>
      <DepartmentForm {...form} />
    </Stack>
  )
}
