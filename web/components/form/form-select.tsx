import { NativeSelect } from "@chakra-ui/react";
import { FormField, InputFieldProps } from "./form-field";
import { useFieldValue, ValueProps } from "./_use-field-value";

type SelectValue = string | number

export interface SelectOption<O extends SelectValue> {
  value: O
  label: string
}

// O comes from the options: with numbers in them onChange gets a number
interface FormSelectProps<O extends SelectValue, V> extends InputFieldProps, ValueProps<O | null, V> {
  options: SelectOption<O>[]
  // text of the empty option; without it the first option is selected
  placeholder?: string
  // value with onChange, or only defaultValue; null is the empty option
  value?: O | null
  defaultValue?: O
  // small and without a visible label, for the header; needs a placeholder
  compact?: boolean
}

export function FormSelect<O extends SelectValue, V = O | null>({ name, options, placeholder, value, defaultValue, transform, validate, onChange, compact, error, ...field }: FormSelectProps<O, V>) {
  const first = placeholder ? null : options[0]?.value ?? null
  // the DOM has only strings, so the original value is taken from the options
  const read = (element: HTMLSelectElement) => options.find((option) => String(option.value) === element.value)?.value ?? null
  const input = useFieldValue({ name, value, initial: defaultValue ?? first, read, transform, validate, onChange, error })
  return (
    <FormField {...field} compact={compact} error={input.error}>
      <NativeSelect.Root size={compact ? "xs" : undefined}>
        <NativeSelect.Field
          {...input.inputProps}
          value={value === null ? "" : value}
          defaultValue={defaultValue}
          onChange={(event) => input.change(read(event.target))}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </FormField>
  )
}
