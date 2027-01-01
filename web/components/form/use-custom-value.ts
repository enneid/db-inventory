import { use } from "react";
import { FormContext } from "./_form-context";
import { FieldValueOptions, useFieldValue } from "./_field-value";

export interface CustomValueOptions<B, V = B> extends Omit<FieldValueOptions<B, V, HTMLInputElement>, "read" | "isMissing" | "value"> {
  // undefined when the control is not controlled
  value?: B
  // null, undefined, "" and [] are empty
  required?: boolean
  // only for the element in the form; the look of the control is up to you
  disabled?: boolean
}

// For a control that is not an input (stars, a map, a calendar...). The value can have any type and lives in the state.
// Put <FieldAnchor {...anchorProps} /> next to the control: it represents the control in the form.
export function useCustomValue<B, V = B>({ required, disabled, ...options }: CustomValueOptions<B, V>) {
  const form = use(FormContext)
  const { value, change, enter, error, inputProps } = useFieldValue<B, V, HTMLInputElement>({
    ...options,
    value: options.value,
    isMissing: (value) => required && isEmpty(value),
  })
  return {
    value,
    change: (next: B) => {
      change(next)
      // there is no DOM event that Form could notice
      form?.changed(inputProps.ref.current)
    },
    // call it when the user leaves the control, to show the error of validate and for changeOn
    touch: inputProps.onBlur,
    // call it when Enter confirms the value, for changeOn; not needed when Enter does something else
    enter,
    error,
    anchorProps: { ...inputProps, required, disabled, isEmpty: isEmpty(value) },
  }
}

const isEmpty = (value: unknown) => value == null || value === "" || (Array.isArray(value) && !value.length)
