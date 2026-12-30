import { Box, Heading, Stack } from "@chakra-ui/react";
import { HeaderContent } from "app-components/header-content";
import { ListFilters } from "app-components/list-filters";
import { EntryTitle } from "./entry-history";
import { EntryList } from "./entry-list";
import { EntryFilters } from "./filters";
import { useEntryScope } from "./use-entry-scope";

export function EntryIndexPage() {
  const { isOwn, params } = useEntryScope()
  return (
    <Stack as="section" gap="4" p="4">
      <HeaderContent>
        <Box flex="1"><ListFilters><EntryFilters /></ListFilters></Box>
      </HeaderContent>
      <Heading as="h2" size="lg"><EntryTitle isOwn={isOwn} /></Heading>
      <EntryList params={params} hide={isOwn ? ["user"] : []} />
    </Stack>
  )
}
