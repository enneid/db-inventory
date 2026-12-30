import { Route } from "react-router";
import { EntryIndexPage } from "./index-page";

// Without Guard: everybody has their own entries. What the page shows depends on useEntryScope.
export const entryRoutes = <Route path="entries" element={<EntryIndexPage />} />
