import { Input } from "@chakra-ui/react";
import { FormField, InputFieldProps } from "./form-field";
import { numberOf } from "./_number-of";
import { useFieldValue, ValueProps } from "./_field-value";

interface FormNumberProps<V> extends InputFieldProps, ValueProps<number | null, V> {
  // value with onChange, or only defaultValue; null is an empty input
  value?: number | null
  min?: number
  max?: number
  // 1: only whole numbers
  step?: number
}

export function FormNumber<V = number | null>({ name, value, defaultValue, parse, transform, validate, onChange, changeOn, min, max, step = 1, error, ...field }: FormNumberProps<V>) {
  const input = useFieldValue({ name, value, initial: null, defaultValue, parse, read: numberOf, transform, validate, onChange, changeOn, error })
  return (
    <FormField {...field} error={input.error}>
      <Input
        {...input.inputProps}
        type="number"
        value={input.controlledValue === null ? "" : input.controlledValue}
        defaultValue={input.defaultValue ?? undefined}
        onChange={(event) => input.change(numberOf(event.target))}
        min={min}
        max={max}
        step={step}
      />
    </FormField>
  )
}
