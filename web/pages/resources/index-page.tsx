import { Box, Button, Heading, HStack, Stack, Table } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link } from "react-router";
import { EditCell } from "app-components/edit-cell";
import { useCan } from "app-components/guard";
import { SlotContent } from "app-components/layout";
import { ListFilters } from "app-components/list-filters";
import { ResourceList } from "app-components/resource-list";
import { TextLink } from "app-components/text-link";
import { userDepartment } from "app-libs/roles";
import { useOwnDepartment } from "app-libs/use-own-department";
import { ResourceModel } from "app-services/cruds/resource-cruds";
import { ResourceFilters } from "./filters";
import { resourceGuards } from "./guards";
import { STATUS_TEXTS } from "./status-texts";

export function ResourceIndexPage() {
  return (
    <Stack as="section" gap="4">
      <SlotContent name="header">
        <Box flex="1"><ListFilters><ResourceFilters /></ListFilters></Box>
        <ResourcesHeader />
      </SlotContent>
      <Heading as="h2" size="lg"><Trans>Resources</Trans></Heading>
      <AccessibleResources />
    </Stack>
  )
}

// shown in the header of the layout
function ResourcesHeader() {
  const can = useCan(userDepartment)

  if (!can(resourceGuards.create)) return null
  return (
    <HStack>
      <Button asChild size="xs"><Link to="draft"><Trans>Add resource</Trans></Link></Button>
    </HStack>
  )
}

function AccessibleResources() {
  const { isAdmin, departmentId } = useOwnDepartment()
  return <ResourceList header={ResourceHeaderRow} row={ResourceRow} params={isAdmin ? {} : { department_id: departmentId }} />
}

function ResourceHeaderRow() {
  return (
    <Table.Row>
      <Table.ColumnHeader><Trans>Code</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Department</Trans></Table.ColumnHeader>
      <Table.ColumnHeader textAlign="end"><Trans>Amount</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Status</Trans></Table.ColumnHeader>
      <Table.ColumnHeader />
    </Table.Row>
  )
}

function ResourceRow({ record }: { record: ResourceModel }) {
  const { t } = useLingui()
  return (
    <Table.Row>
      <Table.Cell><TextLink to={String(record.id)}>{record.code}</TextLink></Table.Cell>
      <Table.Cell>{record.department_code}</Table.Cell>
      <Table.Cell textAlign="end">{record.amount}</Table.Cell>
      <Table.Cell>{t(STATUS_TEXTS[record.status])}</Table.Cell>
      {/* the amount is changed on the show page, and not everybody can open the edit page */}
      <EditCell to={String(record.id)} />
    </Table.Row>
  )
}
