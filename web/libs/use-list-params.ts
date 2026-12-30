import { useSearchParams } from "react-router";

const PAGE = "page"

// Page and filters of a list, kept in the address: /resources?search=cedar&page=2.
// They survive a refresh and the back button, and can be sent as a link. Values of the filters are always texts.
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { [PAGE]: pageText, ...filters }: Record<string, string> = Object.fromEntries(searchParams)

  const setPage = (page: number) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    if (page > 1) next.set(PAGE, String(page))
    else next.delete(PAGE)
    return next
  })
  // Goes back to the first page. Replaces the address, so the back button does not go through each typed letter.
  const setFilters = (values: Record<string, unknown>) => {
    const next = new URLSearchParams()
    for (const [name, value] of Object.entries(values)) if (value != null && value !== "") next.set(name, String(value))
    setSearchParams(next, { replace: true })
  }
  return { page: Math.max(1, Math.floor(Number(pageText)) || 1), filters, setPage, setFilters }
}
