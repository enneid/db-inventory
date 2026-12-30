import { use } from "react";
import { FormContext } from "./_form-context";
import { FieldValueOptions, useFieldValue } from "./_use-field-value";

export interface CustomValueOptions<B, V = B> extends Omit<FieldValueOptions<B, V, HTMLInputElement>, "read" | "value"> {
  // undefined when the control is not controlled
  value?: B
  // null, undefined, "" and [] are empty
  required?: boolean
}

// For a control that is not an input (stars, a map, a calendar...). The value can have any type and lives in the state.
// Put <FieldAnchor {...anchorProps} /> next to the control: it represents the control in the form.
export function useCustomValue<B, V = B>({ required, ...options }: CustomValueOptions<B, V>) {
  const form = use(FormContext)
  const { value, change, error, inputProps } = useFieldValue<B, V, HTMLInputElement>({ ...options, value: options.value })
  return {
    value,
    change: (next: B) => {
      change(next)
      // there is no DOM event that Form could notice
      form?.changed(inputProps.ref.current)
    },
    // call it when the user leaves the control, to show the error of validate
    touch: inputProps.onBlur,
    error,
    anchorProps: { ...inputProps, required, isEmpty: isEmpty(value) },
  }
}

const isEmpty = (value: unknown) => value == null || value === "" || (Array.isArray(value) && !value.length)
