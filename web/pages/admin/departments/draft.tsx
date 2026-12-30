import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate } from "react-router";
import { useCrud } from "../../../components/crud-scope";
import { ErrorMessage } from "../../../components/error-message";
import { DepartmentModel } from "../../../services/cruds/department-cruds";
import { DepartmentForm, DepartmentFormProps } from "./form";

function useDepartmentDraft() {
  const crud = useCrud<DepartmentModel>()
  const navigate = useNavigate()
  const { data: draft, isPending, isLoadingError, error, refetch } = crud.useDraft()
  const create = crud.useCreate()
  const form: DepartmentFormProps = {
    values: draft,
    isSaving: create.isPending,
    error: create.error,
    onSave: (values) => create.mutate(values, { onSuccess: ({ id }) => navigate(`../${id}`) }),
    cancelTo: "..",
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function DepartmentDraft() {
  const { form, isPending, error, retry } = useDepartmentDraft()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not prepare a new department</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>New department</Trans></Heading>
      <DepartmentForm {...form} />
    </Stack>
  )
}
