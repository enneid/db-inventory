import { useId } from "react";
import { Input } from "@chakra-ui/react";
import { FormField, InputFieldProps } from "./form-field";
import { useFieldValue, ValueProps } from "./_field-value";

interface FormTextProps<V> extends InputFieldProps, ValueProps<string, V> {
  type?: "text" | "password"
  // value with onChange, or only defaultValue
  value?: string
  maxLength?: number
  autoComplete?: string
  autoFocus?: boolean
  placeholder?: string
  // small and without a visible label, for the header; needs a placeholder
  compact?: boolean
  // shown while typing; any other text is accepted too
  suggestions?: string[]
}

export function FormText<V = string>({ name, type = "text", value, defaultValue, parse, transform, validate, onChange, changeOn, maxLength, autoComplete, autoFocus, placeholder, compact, suggestions, error, ...field }: FormTextProps<V>) {
  const listId = useId()
  const input = useFieldValue({ name, value, initial: "", defaultValue, parse, read: (element: HTMLInputElement) => element.value, transform, validate, onChange, changeOn, error })
  return (
    <FormField {...field} compact={compact} error={input.error}>
      <Input
        {...input.inputProps}
        type={type}
        size={compact ? "xs" : undefined}
        placeholder={placeholder}
        value={input.controlledValue}
        defaultValue={input.defaultValue}
        onChange={(event) => input.change(event.target.value)}
        maxLength={maxLength}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        list={suggestions && listId}
      />
      {suggestions && <datalist id={listId}>{suggestions.map((text) => <option key={text} value={text} />)}</datalist>}
    </FormField>
  )
}
