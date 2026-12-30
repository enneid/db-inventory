import { ComponentType } from "react";
import { Spinner, Table, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Id } from "../services/cruds/crud-base";
import { useCrud } from "./crud-scope";
import { ErrorMessage } from "./error-message";

interface ResourceListProps<T> {
  // both render a whole Table.Row
  header: ComponentType
  row: ComponentType<{ record: T }>
}

function useResourceList<T extends { id: Id }>() {
  const { data: records = [], isPending, isLoadingError, error, refetch } = useCrud<T>().useIndex()
  return {
    records,
    isPending,
    // a failed background refresh keeps the list on the screen
    error: isLoadingError ? error : null,
    retry: () => { void refetch() },
  }
}

// List of the records of the current CrudScope
export function ResourceList<T extends { id: Id }>({ header: Header, row: Row }: ResourceListProps<T>) {
  const { records, isPending, error, retry } = useResourceList<T>()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the list</Trans></ErrorMessage>
  if (!records.length) return <Text><Trans>No records</Trans></Text>
  return (
    <Table.Root size="sm">
      <Table.Header><Header /></Table.Header>
      <Table.Body>{records.map((record) => <Row key={record.id} record={record} />)}</Table.Body>
    </Table.Root>
  )
}
