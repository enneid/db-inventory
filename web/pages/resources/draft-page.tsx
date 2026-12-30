import { Heading, Spinner, Stack } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useNavigate } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { ResourceCruds } from "app-services/cruds/resource-cruds";
import { RequestError } from "app-services/request-service";
import { ResourceProblem } from "app-services/resource-validator";
import { useService } from "app-web/registry";
import { ResourceForm, ResourceFormError, ResourceFormProps } from "./form";

// Problems found by the API. Its 422 can also have the format of FastAPI, without param and rule.
function apiProblems(error: Error): ResourceProblem[] {
  const detail = error instanceof RequestError && error.status === 422 ? error.body?.detail : null
  return Array.isArray(detail) ? detail.filter((problem) => problem.param && problem.rule) : []
}

function useFormError(error: Error | null): ResourceFormError | null {
  const { t } = useLingui()

  if (!error) return null
  // the code is built from the department and the parameters
  if (error instanceof RequestError && error.status === 409) return { message: t`A resource with these parameters already exists`, problems: [] }
  return { message: `${t`Could not save the resource`}: ${error.message}`, problems: apiProblems(error) }
}

function useResourceDraftPage() {
  const crud = useService(ResourceCruds)
  const navigate = useNavigate()
  const { data: draft, isPending, isLoadingError, error, refetch } = crud.useDraft()
  const create = crud.useCreate()
  const formError = useFormError(create.error)
  const form: ResourceFormProps = {
    values: draft,
    isSaving: create.isPending,
    error: formError,
    onSave: (values) => create.mutate(values, { onSuccess: ({ id }) => navigate(`../${id}`) }),
    cancelTo: "..",
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function ResourceDraftPage() {
  const { form, isPending, error, retry } = useResourceDraftPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not prepare a new resource</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>New resource</Trans></Heading>
      <ResourceForm {...form} />
    </Stack>
  )
}
