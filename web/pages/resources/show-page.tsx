import { Button, DataList, Heading, HStack, Spinner, Stack } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { useCan } from "app-components/guard";
import { EntryHistory } from "app-pages/entries";
import { parseParams, ResourceModel } from "app-services/cruds/resource-cruds";
import { DeleteButton } from "./delete-button";
import { resourceGuards } from "./guards";
import { OperationForm } from "./operation-form";
import { STATUS_TEXTS } from "./status-texts";

function useResourceShowPage() {
  const { id } = useParams()
  const { data: resource, isPending, isLoadingError, error, refetch } = useCrud<ResourceModel>().useShow(id)
  return { resource, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function ResourceShowPage() {
  const { resource, isPending, error, retry } = useResourceShowPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the resource</Trans></ErrorMessage>
  return <ResourceDetails resource={resource} />
}

function ResourceDetails({ resource }: { resource: ResourceModel }) {
  const { t } = useLingui()
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg">{resource.code}</Heading>
      <DataList.Root orientation="horizontal">
        <DataList.Item>
          <DataList.ItemLabel><Trans>Department</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{resource.department_code ?? <Trans>No department</Trans>}</DataList.ItemValue>
        </DataList.Item>
        <DataList.Item>
          <DataList.ItemLabel><Trans>Amount</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{resource.amount}</DataList.ItemValue>
        </DataList.Item>
        <DataList.Item>
          <DataList.ItemLabel><Trans>Status</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{t(STATUS_TEXTS[resource.status])}</DataList.ItemValue>
        </DataList.Item>
        {parseParams(resource.params).map(([name, value]) => (
          <DataList.Item key={name}>
            <DataList.ItemLabel>{name}</DataList.ItemLabel>
            <DataList.ItemValue>{value}</DataList.ItemValue>
          </DataList.Item>
        ))}
        {resource.description && <DescriptionItem description={resource.description} />}
      </DataList.Root>
      <OperationForm resource={resource} />
      <HStack>
        <EditButton resource={resource} />
        <DeleteButton resource={resource} />
        <Button asChild size="sm" variant="outline"><Link to=".."><Trans>Back to the list</Trans></Link></Button>
      </HStack>
      <EntryHistory params={{ resource_id: resource.id }} hide={["resource", "department"]} source={() => resource.department_id} />
    </Stack>
  )
}

function DescriptionItem({ description }: { description: string }) {
  return (
    <DataList.Item>
      <DataList.ItemLabel><Trans>Description</Trans></DataList.ItemLabel>
      <DataList.ItemValue>{description}</DataList.ItemValue>
    </DataList.Item>
  )
}

function EditButton({ resource }: { resource: ResourceModel }) {
  const can = useCan(() => resource.department_id)

  if (!can(resourceGuards.update)) return null
  return <Button asChild size="sm"><Link to="edit"><Trans>Edit</Trans></Link></Button>
}
