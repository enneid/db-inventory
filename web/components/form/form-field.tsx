import { ReactNode } from "react";
import { Field } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";

export interface FormFieldProps {
  label: ReactNode
  // text prepared with the msg macro, translated here
  error?: MessageDescriptor
  help?: ReactNode
  required?: boolean
  // the input
  children?: ReactNode
}

// what the inputs built on FormField take besides their own props
export type InputFieldProps = Omit<FormFieldProps, "children"> & { name: string }

// label, input, help and validation error
export function FormField({ label, error, help, required, children }: FormFieldProps) {
  return (
    <Field.Root required={required} invalid={!!error}>
      <Field.Label>{label}</Field.Label>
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
