import { ReactNode } from "react";
import { Field, VisuallyHidden } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";

export interface FormFieldProps {
  label: ReactNode
  // text prepared with the msg macro, translated here
  error?: MessageDescriptor
  help?: ReactNode
  required?: boolean
  // Only the user can not change it: the value is in the form and is checked as always. What is not to be checked has no required.
  disabled?: boolean
  // the label is only for screen readers
  compact?: boolean
  // the input
  children?: ReactNode
}

// what the inputs built on FormField take besides their own props
export type InputFieldProps = Omit<FormFieldProps, "children" | "compact"> & { name: string }

// label, input, help and validation error
export function FormField({ label, error, help, required, disabled, compact, children }: FormFieldProps) {
  return (
    <Field.Root required={required} disabled={disabled} invalid={!!error}>
      {compact ? <VisuallyHidden asChild><Field.Label>{label}</Field.Label></VisuallyHidden> : <Field.Label>{label}</Field.Label>}
      {children}
      {help && <Field.HelperText>{help}</Field.HelperText>}
      <FormFieldError error={error} />
    </Field.Root>
  )
}

// works only inside Field.Root
export function FormFieldError({ error }: { error?: MessageDescriptor }) {
  const { t } = useLingui()

  if (!error) return null
  return <Field.ErrorText>{t(error)}</Field.ErrorText>
}
