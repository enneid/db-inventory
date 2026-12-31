import { Box, Heading, Stack } from "@chakra-ui/react";
import { SlotContent } from "app-components/layout";
import { ListFilters } from "app-components/list-filters";
import { EntryTitle } from "./entry-history";
import { EntryList } from "./entry-list";
import { EntryFilters } from "./filters";
import { useEntryScope } from "./use-entry-scope";

export function EntryIndexPage() {
  const { isOwn, params } = useEntryScope()
  return (
    <Stack as="section" gap="4">
      <SlotContent name="header">
        <Box flex="1"><ListFilters><EntryFilters /></ListFilters></Box>
      </SlotContent>
      <Heading as="h2" size="lg"><EntryTitle isOwn={isOwn} /></Heading>
      <EntryList params={params} hide={isOwn ? ["user"] : []} />
    </Stack>
  )
}
