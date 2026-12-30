import { Heading, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { DepartmentSource } from "app-libs/roles";
import { EntryColumn, EntryList } from "./entry-list";
import { useEntryScope } from "./use-entry-scope";

interface EntryHistoryProps {
  // what the page is about: { resource_id: 5 }
  params: Record<string, unknown>
  hide: EntryColumn[]
  // department of the record on the page
  source: DepartmentSource
}

// Section of a show page. The user sees only the entries they have access to.
export function EntryHistory({ params, hide, source }: EntryHistoryProps) {
  const { isOwn, params: scope } = useEntryScope(source)
  return (
    <Stack as="section" gap="4">
      <Heading as="h3" size="md"><EntryTitle isOwn={isOwn} /></Heading>
      <EntryList params={{ ...params, ...scope }} hide={isOwn ? [...hide, "user"] : hide} />
    </Stack>
  )
}

export function EntryTitle({ isOwn }: { isOwn: boolean }) {
  if (isOwn) return <Trans>My history</Trans>
  return <Trans>History</Trans>
}
