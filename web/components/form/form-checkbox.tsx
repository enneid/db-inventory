import { Checkbox, Field } from "@chakra-ui/react";
import { FormFieldError, InputFieldProps } from "./form-field";
import { useFieldValue, ValueProps } from "./_use-field-value";

interface FormCheckboxProps<V> extends InputFieldProps, ValueProps<boolean, V> {
  // value with onChange, or only defaultValue
  value?: boolean
  defaultValue?: boolean
}

// The label is next to the box, so it does not use FormField. required: the box has to be checked.
export function FormCheckbox<V = boolean>({ name, label, error, help, required, value, defaultValue, transform, validate, onChange }: FormCheckboxProps<V>) {
  const input = useFieldValue({ name, value, initial: defaultValue ?? false, read: (element: HTMLInputElement) => element.checked, transform, validate, onChange, error })
  return (
    <Field.Root required={required} invalid={!!input.error}>
      {/* Chakra also has the state "indeterminate", which is not checked */}
      <Checkbox.Root name={input.inputProps.name} checked={value} defaultChecked={defaultValue} onCheckedChange={({ checked }) => input.change(checked === true)}>
        <Checkbox.HiddenInput {...input.inputProps} />
        <Checkbox.Control />
        <Checkbox.Label>{label}</Checkbox.Label>
      </Checkbox.Root>
      {help && <Field.HelperText>{help}</Field.HelperText>}
      <FormFieldError error={input.error} />
    </Field.Root>
  )
}
