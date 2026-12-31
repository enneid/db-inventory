import { ComponentType, ReactNode } from "react";
import { Spinner, Stack, Table, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useListParams } from "app-libs/use-list-params";
import { Id } from "app-services/cruds/crud-base";
import { useCrud } from "./crud-scope";
import { ErrorMessage } from "./error-message";
import { ListFilters } from "./list-filters";
import { ListPagination } from "./list-pagination";

const PAGE_SIZE = 20

interface ResourceListProps<T> {
  // both render a whole Table.Row
  header: ComponentType
  row: ComponentType<{ record: T }>
  // filters that the user can not change; they win with the ones from the address
  params?: Record<string, unknown>
  // inputs from app-components/form, named like the filters of the API
  filters?: ReactNode
}

function useResourceList<T extends { id: Id }>(params?: Record<string, unknown>) {
  const crud = useCrud<T>()
  const { page: wantedPage, filters, setPage } = useListParams()
  const query = { ...filters, ...params }
  const { data: total, isPlaceholderData: isOldTotal } = crud.useCount(query)
  // the address can have a page that is not there any more
  const lastPage = total === undefined || isOldTotal ? wantedPage : Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(wantedPage, lastPage)
  const { data: records = [], isPending, isLoadingError, error, refetch } = crud.useIndex({ ...query, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
  return {
    content: {
      records,
      isPending,
      // a failed background refresh keeps the list on the screen
      error: isLoadingError ? error : null,
      retry: () => { void refetch() },
    },
    pagination: { total, page, pageSize: PAGE_SIZE, onPageChange: setPage },
  }
}

// List of the records of the current CrudScope, with pages and filters kept in the address (useListParams)
export function ResourceList<T extends { id: Id }>({ header, row, params, filters }: ResourceListProps<T>) {
  const { content, pagination } = useResourceList<T>(params)
  return (
    <Stack gap="4">
      {filters && <ListFilters>{filters}</ListFilters>}
      <ListContent header={header} row={row} {...content} />
      {!!pagination.total && <ListPagination {...pagination} />}
    </Stack>
  )
}

interface ListContentProps<T> extends Pick<ResourceListProps<T>, "header" | "row"> {
  records: T[]
  isPending: boolean
  error: Error | null
  retry: () => void
}

function ListContent<T extends { id: Id }>({ header: Header, row: Row, records, isPending, error, retry }: ListContentProps<T>) {
  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the list</Trans></ErrorMessage>
  if (!records.length) return <Text><Trans>No records</Trans></Text>
  return (
    <Table.ScrollArea borderWidth="1px" borderRadius="md">
      <Table.Root size="sm">
        <Table.Header><Header /></Table.Header>
        {/* the frame already draws the line under the last row */}
        <Table.Body css={{ "& tr:last-child td": { borderBottomWidth: 0 } }}>
          {records.map((record) => <Row key={record.id} record={record} />)}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  )
}
