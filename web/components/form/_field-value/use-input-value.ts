import { RefObject, use, useEffect, useRef, useState } from "react";
import { get, isEqual } from "lodash";
import { FormContext } from "app-components/form/_form-context";
import { isFocusIn } from "app-components/form/_read-values";
import { FieldValueOptions } from "./use-field-value";
import { useFormReset } from "app-components/form/_use-form-reset";
import { writeDefault, writeValue } from "./write-element";
import { useChangeStrategy } from "app-components/form/use-change-strategy";

interface InputValueOptions<B, V, E extends Element> extends Pick<FieldValueOptions<B, V, E>, "name" | "value" | "initial" | "read" | "defaultValue" | "parse" | "changeOn"> {
  ref: RefObject<E>
  // the value before transform, when changeOn says so
  onChange: (raw: B) => void
  // tells the form what the value is now
  publish: (raw: B) => void
  // the page gave another value to the group around, and the input shows it
  onPageChange: () => void
}

// What an input shows, and what changes it: the user, the page or form.reset(). It knows nothing about errors.
export function useInputValue<B, V, E extends HTMLInputElement | HTMLSelectElement>({ ref, name, value, initial: empty, read, defaultValue, parse, changeOn, onChange, publish, onPageChange }: InputValueOptions<B, V, E>) {
  const form = use(FormContext)
  const given = defaultValue === undefined ? get(form?.defaults, name) : defaultValue
  const initial = (given != null && parse ? parse(given as V) : given as B) ?? empty
  const [ownValue, setOwnValue] = useState<B>(initial)
  // onChange waits, so a controlled input shows what the user typed, and not yet value
  const [isDraft, setDraft] = useState(false)
  const isControlled = value !== undefined
  const current = isControlled && !isDraft ? value : ownValue

  const strategy = useChangeStrategy((raw: B) => {
    setDraft(false)
    onChange(raw)
  }, changeOn)
  const forget = () => {
    strategy.cancel()
    setDraft(false)
  }

  // the page gave another value, which is newer than what waits
  const lastValue = useRef(value)
  useEffect(() => {
    if (isEqual(value, lastValue.current)) return
    lastValue.current = value
    forget()
  }, [value])

  // before the next effect, which can publish a newer value
  useEffect(() => { publish(current) })

  // The value of a group around was changed by the page. An input whose part is the same keeps what is typed.
  const update = isControlled || defaultValue !== undefined ? undefined : form?.update
  const lastUpdate = useRef(update)
  useEffect(() => {
    if (update === lastUpdate.current) return
    lastUpdate.current = update
    if (!update || isEqual(get(update.previous, name), given)) return
    forget()
    setOwnValue(initial)
    if (read) writeValue(ref.current, initial)
    publish(initial)
    onPageChange()
  })

  // form.reset() does not call onChange
  useFormReset(ref, () => {
    forget()
    setOwnValue(initial)
    // the browser changes the element after this event
    if (read && !isControlled) writeDefault(ref.current, initial)
  })

  const change = (raw: B) => {
    publish(raw)
    setOwnValue(raw)
    setDraft(true)
    strategy.change(raw)
    if (!ref.current || !isFocusIn(ref.current)) strategy.settle()
  }

  return { current, initial, isControlled, change, strategy }
}
