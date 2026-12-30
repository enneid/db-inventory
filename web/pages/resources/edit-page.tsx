import { Button, Heading, HStack, Spinner, Stack } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link, useNavigate, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormSelect } from "app-components/form";
import { ResourceModel, ResourceStatus } from "app-services/cruds/resource-cruds";
import { DescriptionField } from "./description-field";
import { STATUS_TEXTS } from "./status-texts";

type ResourceChange = Pick<ResourceModel, "description" | "status">

function useResourceEditPage() {
  const { id } = useParams()
  const crud = useCrud<ResourceModel>()
  const navigate = useNavigate()
  const { data: resource, isPending, isLoadingError, error, refetch } = crud.useEdit(id)
  const update = crud.useUpdate()
  const form: ResourceEditFormProps = {
    resource,
    isSaving: update.isPending,
    error: update.error,
    onSave: (data) => update.mutate({ id, data }, { onSuccess: () => navigate(`../${id}`) }),
  }
  return { form, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function ResourceEditPage() {
  const { form, isPending, error, retry } = useResourceEditPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the resource</Trans></ErrorMessage>
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg">{form.resource.code}</Heading>
      <ResourceEditForm {...form} />
    </Stack>
  )
}

interface ResourceEditFormProps {
  resource: ResourceModel
  isSaving: boolean
  error: Error | null
  onSave: (values: ResourceChange) => void
}

// the rest can not be updated: the parameters make the code, and the amount changes only with operations
function ResourceEditForm({ resource, isSaving, error, onSave }: ResourceEditFormProps) {
  const { t } = useLingui()
  const statuses = Object.entries(STATUS_TEXTS).map(([value, text]) => ({ value: value as ResourceStatus, label: t(text) }))
  return (
    <Form onSubmit={onSave}>
      <Stack gap="4">
        {error && <ErrorMessage error={error}><Trans>Could not save the resource</Trans></ErrorMessage>}
        <DescriptionField defaultValue={resource.description} />
        <FormSelect
          required
          name="status"
          label={<Trans>Status</Trans>}
          help={<Trans>Only an active resource can be added and taken, only an obsolete one can be deleted</Trans>}
          options={statuses}
          defaultValue={resource.status}
        />
        <HStack>
          <Button type="submit" size="sm" loading={isSaving}><Trans>Save</Trans></Button>
          <Button asChild size="sm" variant="outline"><Link to={`../${resource.id}`}><Trans>Cancel</Trans></Link></Button>
        </HStack>
      </Stack>
    </Form>
  )
}
