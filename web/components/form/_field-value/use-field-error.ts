import { RefObject, use, useEffect, useRef, useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { FormContext, FormErrors } from "app-components/form/_form-context";
import { isNativelyCorrect, nativeError } from "./native-error";
import { FieldValueOptions } from "./use-field-value";
import { useFormReset } from "app-components/form/_use-form-reset";

interface FieldErrorOptions<B, V, E extends Element> extends Pick<FieldValueOptions<B, V, E>, "validate" | "isMissing" | "error"> {
  ref: RefObject<E>
  // in the form, with the prefix of the group
  fullName: string
  // what the input shows, before transform
  current: B
  convert: (raw: B) => V
}

// Is the value of an input correct, and when to show that it is not.
// Call it after useInputValue: the error of a disabled input is checked when the change by the page is already in the element.
export function useFieldError<B, V, E extends HTMLInputElement | HTMLSelectElement>({ ref, fullName, current, convert, validate, isMissing, error }: FieldErrorOptions<B, V, E>) {
  const { t } = useLingui()
  const form = use(FormContext)
  // the error waits until the user leaves the input or tries to send the form
  const [touched, setTouched] = useState(false)
  useFormReset(ref, () => setTouched(false))

  const problem = validate?.(convert(current)) || undefined
  const message = problem ? t(problem) : ""
  // the browser does not send a form with such an input
  useEffect(() => { ref.current?.setCustomValidity(message) }, [message])

  // another input with the same name can appear in this place, and the error is not about it
  const clearError = form?.clearError
  useEffect(() => () => clearError?.(fullName), [clearError, fullName])

  // the browser checks the other ones, before the form is sent
  const disabledError = () => ref.current.matches(":disabled") ? problem || nativeError(ref.current) : undefined
  const hasDisabledError = useRef(false)
  const validateDisabled = (): FormErrors => {
    const error = disabledError()
    hasDisabledError.current = !!error
    return error ? { [fullName]: error } : {}
  }
  // only the page can correct a disabled input, and Form does not see such a change
  useEffect(() => {
    if (!hasDisabledError.current || disabledError()) return
    hasDisabledError.current = false
    clearError(fullName)
  })

  // about the given value, which can be newer than the one from the last render
  const isCorrect = (raw: B) => {
    const isComplete = isMissing ? !isMissing(raw) : isNativelyCorrect(ref.current)
    return isComplete && !validate?.(convert(raw))
  }

  return {
    error: (touched && problem) || form?.errors[fullName] || error,
    touch: () => setTouched(true),
    validateDisabled,
    isCorrect,
  }
}
