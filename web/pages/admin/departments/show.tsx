import { Button, DataList, Heading, HStack, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link, useParams } from "react-router";
import { useCrud } from "../../../components/crud-scope";
import { ErrorMessage } from "../../../components/error-message";
import { DepartmentModel } from "../../../services/cruds/department-cruds";

function useDepartmentShow() {
  const { id } = useParams()
  const { data: department, isPending, isLoadingError, error, refetch } = useCrud<DepartmentModel>().useShow(id)
  return { department, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function DepartmentShow() {
  const { department, isPending, error, retry } = useDepartmentShow()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the department</Trans></ErrorMessage>
  return <DepartmentDetails department={department} />
}

function DepartmentDetails({ department }: { department: DepartmentModel }) {
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg">{department.name}</Heading>
      <DataList.Root orientation="horizontal">
        <DataList.Item>
          <DataList.ItemLabel><Trans>Code</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{department.code}</DataList.ItemValue>
        </DataList.Item>
        <DataList.Item>
          <DataList.ItemLabel><Trans>Name</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{department.name}</DataList.ItemValue>
        </DataList.Item>
      </DataList.Root>
      <HStack>
        <Button asChild size="sm"><Link to="edit"><Trans>Edit</Trans></Link></Button>
        <Button asChild size="sm" variant="outline"><Link to=".."><Trans>Back to the list</Trans></Link></Button>
      </HStack>
    </Stack>
  )
}
