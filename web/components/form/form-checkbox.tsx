import { useRef } from "react";
import { Checkbox, Field } from "@chakra-ui/react";
import { FormFieldError, InputFieldProps } from "./form-field";
import { useFieldValue, ValueProps } from "./_field-value";
import { useFormReset } from "./_use-form-reset";

interface FormCheckboxProps<V> extends InputFieldProps, ValueProps<boolean, V> {
  // value with onChange, or only defaultValue
  value?: boolean
}

function useFormCheckbox<V>(options: Omit<FormCheckboxProps<V>, "label" | "help" | "required" | "disabled">) {
  const input = useFieldValue({ ...options, value: options.value, initial: false, read: (element: HTMLInputElement) => element.checked })

  // After form.reset() Chakra reports its first value as a change, in its own listener of this event.
  const isResetting = useRef(false)
  useFormReset(input.inputProps.ref, () => {
    isResetting.current = true
    setTimeout(() => { isResetting.current = false })
  })
  const change = (checked: boolean) => { if (!isResetting.current) input.change(checked) }
  return { ...input, change }
}

// The label is next to the box, so it does not use FormField. required: the box has to be checked.
export function FormCheckbox<V = boolean>({ name, label, error, help, required, disabled, value, defaultValue, parse, transform, validate, onChange, changeOn }: FormCheckboxProps<V>) {
  const input = useFormCheckbox({ name, value, defaultValue, parse, transform, validate, onChange, changeOn, error })
  return (
    <Field.Root required={required} disabled={disabled} invalid={!!input.error}>
      {/* Chakra also has the state "indeterminate", which is not checked */}
      <Checkbox.Root name={input.inputProps.name} checked={input.value} onCheckedChange={({ checked }) => input.change(checked === true)}>
        <Checkbox.HiddenInput {...input.inputProps} />
        <Checkbox.Control />
        <Checkbox.Label>{label}</Checkbox.Label>
      </Checkbox.Root>
      {help && <Field.HelperText>{help}</Field.HelperText>}
      <FormFieldError error={input.error} />
    </Field.Root>
  )
}
