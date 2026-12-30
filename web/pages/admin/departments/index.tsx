import { Button, Heading, HStack, Stack, Table } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { HeaderContent } from "../../../components/header-content";
import { ResourceList } from "../../../components/resource-list";
import { DepartmentModel } from "../../../services/cruds/department-cruds";

export function DepartmentIndex() {
  return (
    <Stack as="section" gap="4" p="4">
      <HeaderContent><DepartmentsHeader /></HeaderContent>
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
    </Table.Row>
  )
}

function DepartmentRow({ record }: { record: DepartmentModel }) {
  return (
    <Table.Row>
      <Table.Cell><Link to={String(record.id)}>{record.code}</Link></Table.Cell>
      <Table.Cell>{record.name}</Table.Cell>
    </Table.Row>
  )
}
