import { ReactNode, useEffect, useRef, useState } from "react";
import { Flex } from "@chakra-ui/react";
import { useLocation, useNavigationType } from "react-router";
import { Form } from "app-components/form";
import { useListParams } from "app-libs/use-list-params";

const DELAY = 300

function useListFilters() {
  const { setFilters } = useListParams()
  const form = useRef<HTMLFormElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const submit = (values: Record<string, unknown>) => {
    clearTimeout(timer.current)
    setFilters(values)
  }
  const change = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => form.current?.requestSubmit(), DELAY)
  }
  return { form, submit, change }
}

// The inputs read the address only when they appear. The filters replace the address, so any other change of it
// (the back button, a link) comes from outside, and the inputs have to appear again.
function useAddressKey() {
  const location = useLocation()
  const type = useNavigationType()
  const [key, setKey] = useState(location.key)
  useEffect(() => { if (type !== "REPLACE") setKey(location.key) }, [location.key, type])
  return key
}

// Form of the filters, sent while typing. The names of the inputs are the names of the filters in the API,
// and their default values come from useListParams().
export function ListFilters({ children }: { children: ReactNode }) {
  return <FiltersForm key={useAddressKey()}>{children}</FiltersForm>
}

function FiltersForm({ children }: { children: ReactNode }) {
  const { form, submit, change } = useListFilters()
  return (
    <Form ref={form} role="search" onSubmit={submit}>
      <Flex gap="4" onChange={change}>{children}</Flex>
    </Form>
  )
}
