import { use, useEffect, useRef, useState } from "react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { FormContext } from "./_form-context";

// B: what the input gives by itself, V: what onChange gets. They are the same without transform.
// V comes only from transform, so a wrong type in validate or onChange is an error.
export interface ValueProps<B, V = B> {
  // changes the value before validate and onChange; it runs on each render, so it has to be pure
  transform?: (value: B) => V
  // returns what is wrong (msg macro), or nothing; a wrong value stops the form from being sent
  validate?: (value: NoInfer<V>) => MessageDescriptor | null | undefined | void
  onChange?: (value: NoInfer<V>) => void
}

export interface FieldValueOptions<B, V, E extends Element> extends ValueProps<B, V> {
  name: string
  // undefined when the input is not controlled
  value: B | undefined
  initial: B
  // value of the DOM element, before transform; without it the last value given to change
  read?: (element: E) => B
  // from the page, e.g. found by the API
  error?: MessageDescriptor
}

// shared by the inputs of this folder
export function useFieldValue<B, V, E extends HTMLInputElement | HTMLSelectElement>({ name, value, initial, read, transform, validate, onChange, error }: FieldValueOptions<B, V, E>) {
  const { t } = useLingui()
  const ref = useRef<E>(null)
  const form = use(FormContext)
  const fullName = (form?.prefix ?? "") + name
  const [ownValue, setOwnValue] = useState<B>(initial)
  // the error waits until the user leaves the input or tries to send the form
  const [touched, setTouched] = useState(false)

  const convert = (raw: B) => (transform ? transform(raw) : raw) as V
  const current = value === undefined ? ownValue : value
  const problem = validate?.(convert(current)) || undefined
  const message = problem ? t(problem) : ""

  // the browser does not send a form with such an input
  useEffect(() => { ref.current?.setCustomValidity(message) }, [message])

  // Form reads the element when it is sent; set after each render, because transform can change
  useEffect(() => { form?.entries.set(ref.current, { read: () => convert(read ? read(ref.current) : current) }) })

  // another input with the same name can appear in this place, and the error is not about it
  const clearError = form?.clearError
  useEffect(() => () => clearError?.(fullName), [clearError, fullName])

  // form.reset() does not call onChange
  useEffect(() => {
    const element = ref.current?.form
    const reset = () => {
      setOwnValue(initial)
      setTouched(false)
    }
    element?.addEventListener("reset", reset)
    return () => element?.removeEventListener("reset", reset)
  }, [initial])

  // Form and groups read the value from the element or, without read, from the last render
  const change = (raw: B) => {
    if (!read) form?.entries.set(ref.current, { read: () => convert(raw) })
    setOwnValue(raw)
    onChange?.(convert(raw))
  }
  const touch = () => setTouched(true)
  return {
    value: current,
    change,
    error: (touched && problem) || form?.errors[fullName] || error,
    inputProps: { ref, name: fullName, onBlur: touch, onInvalid: touch },
  }
}
