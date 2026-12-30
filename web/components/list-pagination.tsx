import { Button, ButtonGroup, Flex, Pagination, Text } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";

interface ListPaginationProps {
  // number of the records on all pages
  total: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}

export function ListPagination({ total, ...pages }: ListPaginationProps) {
  return (
    <Flex align="center" justify="space-between" gap="4">
      <Text><Trans>Total: {total}</Trans></Text>
      <PageButtons total={total} {...pages} />
    </Flex>
  )
}

function PageButtons({ total, page, pageSize, onPageChange }: ListPaginationProps) {
  const { t } = useLingui()

  if (total <= pageSize) return null
  return (
    <Pagination.Root count={total} page={page} pageSize={pageSize} onPageChange={(details) => onPageChange(details.page)}>
      <ButtonGroup size="xs" variant="ghost">
        <Pagination.PrevTrigger asChild><Button aria-label={t`Previous page`}>‹</Button></Pagination.PrevTrigger>
        <Pagination.Items render={({ value }) => <Button variant={value === page ? "solid" : "ghost"}>{value}</Button>} />
        <Pagination.NextTrigger asChild><Button aria-label={t`Next page`}>›</Button></Pagination.NextTrigger>
      </ButtonGroup>
    </Pagination.Root>
  )
}
