import { Button, Heading, HStack, Stack, Table } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { EditCell } from "app-components/edit-cell";
import { HeaderContent } from "app-components/header-content";
import { ResourceList } from "app-components/resource-list";
import { UserModel } from "app-services/cruds/user-cruds";

export function UserIndexPage() {
  return (
    <Stack as="section" gap="4" p="4">
      <HeaderContent><UsersHeader /></HeaderContent>
      <Heading as="h2" size="lg"><Trans>Users</Trans></Heading>
      <ResourceList header={UserHeaderRow} row={UserRow} />
    </Stack>
  )
}

// shown in the header of the layout
function UsersHeader() {
  return (
    <HStack>
      <Button asChild size="xs"><Link to="draft"><Trans>Add user</Trans></Link></Button>
    </HStack>
  )
}

function UserHeaderRow() {
  return (
    <Table.Row>
      <Table.ColumnHeader><Trans>Username</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Role</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Department</Trans></Table.ColumnHeader>
      <Table.ColumnHeader />
    </Table.Row>
  )
}

function UserRow({ record }: { record: UserModel }) {
  return (
    <Table.Row>
      <Table.Cell><Link to={String(record.id)}>{record.username}</Link></Table.Cell>
      <Table.Cell>{record.role}</Table.Cell>
      <Table.Cell>{record.department_code}</Table.Cell>
      <EditCell to={`${record.id}/edit`} />
    </Table.Row>
  )
}
