import { RefObject, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useFormErrors } from "app-components/form";
import { DefinitionsValues } from "./form-values";

// also the names of the arrays
export type TabName = keyof DefinitionsValues
const NO_ERRORS: Record<TabName, number> = { types: 0, parameters: 0 }

// The hidden tab stays in the form, so its errors have to open it: the browser says nothing about an input that it can not focus.
// changes: new after each change inside, to count the errors again.
export function useTabErrors(changes: unknown[]) {
  const [tab, setTab] = useState<TabName>("types")
  const panels: Record<TabName, RefObject<HTMLDivElement>> = { types: useRef(null), parameters: useRef(null) }
  // Wrong inputs (required, min...), counted from the first attempt to send the form. The service is not asked until they are correct.
  const [invalid, setInvalid] = useState<Record<TabName, number> | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const typeErrors = useFormErrors("types")
  const paramErrors = useFormErrors("parameters")
  const attempt = typeErrors.attempt

  const countInvalid = () => ({ types: invalidInputs(panels.types.current), parameters: invalidInputs(panels.parameters.current) })
  useEffect(() => { if (invalid) setInvalid(countInvalid()) }, changes)

  // Before the browser looks for an input to focus, which happens after this event.
  const showInvalid = () => {
    const found = countInvalid()
    flushSync(() => {
      setInvalid(found)
      if (!found[tab]) setTab(otherTab(tab))
    })
  }

  // errors from the service
  const names = { types: typeErrors.names, parameters: paramErrors.names }
  useEffect(() => {
    if (!names.types.length && !names.parameters.length) return
    if (!names[tab].length) setTab(otherTab(tab))
    // the input can get the focus only when its tab is visible
    setFocusRequest(attempt)
  }, [attempt])
  useEffect(() => { if (focusRequest) focusFirst(panels[tab].current, names[tab]) }, [focusRequest])

  const { types, parameters } = invalid ?? NO_ERRORS
  const counts: Record<TabName, number> = { types: types + names.types.length, parameters: parameters + names.parameters.length }
  const panelProps = (name: TabName) => ({
    ref: panels[name],
    value: name,
    // Chakra shows the panel a moment later, too late for the focus
    hidden: name !== tab,
  })
  return { tab, setTab, panelProps, showInvalid, counts }
}

const otherTab = (tab: TabName): TabName => tab === "types" ? "parameters" : "types"

const inputsOf = (panel: HTMLElement) => Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"))
const invalidInputs = (panel: HTMLElement) => inputsOf(panel).filter((input) => input.willValidate && !input.validity.valid).length
const focusFirst = (panel: HTMLElement, names: string[]) => inputsOf(panel).find((input) => names.includes(input.name))?.focus()
