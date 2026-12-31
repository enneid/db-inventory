import { createContext, use } from "react";
import { Table } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { CrudScope } from "app-components/crud-scope";
import { ResourceList } from "app-components/resource-list";
import { TextLink } from "app-components/text-link";
import { EntryCruds, EntryModel } from "app-services/cruds/entry-cruds";
import { OPERATION_TEXTS } from "./operation-texts";

export type EntryColumn = "resource" | "department" | "user"

interface EntryListProps {
  // filters of the API that the user can not change
  params: Record<string, unknown>
  // columns that would have the same value in each row
  hide?: EntryColumn[]
}

// ResourceList renders the rows, so they can not get it in props
const HiddenColumns = createContext<EntryColumn[]>([])

// The newest first. It has its own CrudScope, so it can be on a page of another resource.
export function EntryList({ params, hide = [] }: EntryListProps) {
  return (
    <CrudScope key="entries" crud={EntryCruds}>
      <HiddenColumns value={hide}>
        <ResourceList header={EntryHeaderRow} row={EntryRow} params={params} />
      </HiddenColumns>
    </CrudScope>
  )
}

function EntryHeaderRow() {
  const hidden = use(HiddenColumns)
  return (
    <Table.Row>
      <Table.ColumnHeader><Trans>Date</Trans></Table.ColumnHeader>
      <Table.ColumnHeader><Trans>Operation</Trans></Table.ColumnHeader>
      <Table.ColumnHeader textAlign="end"><Trans>Amount</Trans></Table.ColumnHeader>
      {!hidden.includes("resource") && <Table.ColumnHeader><Trans>Resource</Trans></Table.ColumnHeader>}
      {!hidden.includes("department") && <Table.ColumnHeader><Trans>Department</Trans></Table.ColumnHeader>}
      {!hidden.includes("user") && <Table.ColumnHeader><Trans>User</Trans></Table.ColumnHeader>}
      <Table.ColumnHeader><Trans>Comment</Trans></Table.ColumnHeader>
    </Table.Row>
  )
}

function EntryRow({ record: entry }: { record: EntryModel }) {
  const hidden = use(HiddenColumns)
  const { i18n } = useLingui()
  return (
    <Table.Row>
      {/* the API sends UTC without a time zone */}
      <Table.Cell whiteSpace="nowrap">{i18n.date(new Date(`${entry.created_at}Z`), { dateStyle: "short", timeStyle: "short" })}</Table.Cell>
      <Table.Cell><Operation name={entry.operation} /></Table.Cell>
      <Table.Cell textAlign="end">{entry.amount}</Table.Cell>
      {!hidden.includes("resource") && <Table.Cell><ResourceLink entry={entry} /></Table.Cell>}
      {!hidden.includes("department") && <Table.Cell>{entry.department_code}</Table.Cell>}
      {!hidden.includes("user") && <Table.Cell>{entry.username}</Table.Cell>}
      <Table.Cell>{entry.message}</Table.Cell>
    </Table.Row>
  )
}

function Operation({ name }: { name: string }) {
  const { t } = useLingui()
  const text = OPERATION_TEXTS[name]
  return text ? t(text) : name
}

function ResourceLink({ entry }: { entry: EntryModel }) {
  // the resource has been deleted
  if (entry.resource_id === null) return entry.resource_code
  return <TextLink to={`/resources/${entry.resource_id}`}>{entry.resource_code}</TextLink>
}
