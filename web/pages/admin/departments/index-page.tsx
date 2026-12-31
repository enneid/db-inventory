import { Button, Heading, HStack, Stack, Table } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { EditCell } from "app-components/edit-cell";
import { SlotContent } from "app-components/layout";
import { ResourceList } from "app-components/resource-list";
import { TextLink } from "app-components/text-link";
import { DepartmentModel } from "app-services/cruds/department-cruds";

export function DepartmentIndexPage() {
  return (
    <Stack as="section" gap="4">
      <SlotContent name="header"><DepartmentsHeader /></SlotContent>
      <Heading as="h2" size="lg"><Trans>Departments</Trans></Heading>
      <ResourceList header={DepartmentHeaderRow} row={DepartmentRow} />
    </Stack>
  )
}

// shown in the header of the layout
function DepartmentsHeader() {
  return (
    <HStack>
      <Button asChild size="xs"><Link to="draft"><Trans>Add department</Trans></Link></Button>
    </HStack>
  )
}

function DepartmentHeaderRow() {
  return (
    <Table.Row>
      <Table.ColumnHeader><Trans>Code</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Name</Trans></Table.ColumnHeader>
      <Table.ColumnHeader />
    </Table.Row>
  )
}

function DepartmentRow({ record }: { record: DepartmentModel }) {
  return (
    <Table.Row>
      <Table.Cell><TextLink to={String(record.id)}>{record.code}</TextLink></Table.Cell>
      <Table.Cell>{record.name}</Table.Cell>
      <EditCell to={`${record.id}/edit`} />
    </Table.Row>
  )
}
