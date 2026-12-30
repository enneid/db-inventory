import { Button, DataList, Heading, HStack, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { parseParams, ResourceModel } from "app-services/cruds/resource-cruds";
import { OperationForm } from "./operation-form";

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
        {parseParams(resource.params).map(([name, value]) => (
          <DataList.Item key={name}>
            <DataList.ItemLabel>{name}</DataList.ItemLabel>
            <DataList.ItemValue>{value}</DataList.ItemValue>
          </DataList.Item>
        ))}
      </DataList.Root>
      <OperationForm resource={resource} />
      <HStack>
        <Button asChild size="sm" variant="outline"><Link to=".."><Trans>Back to the list</Trans></Link></Button>
      </HStack>
    </Stack>
  )
}
