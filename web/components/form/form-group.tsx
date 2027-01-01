import { ReactNode, useEffect } from "react";
import { Fieldset } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { FormContext } from "./_form-context";
import { FormGroupOptions, useFormGroup } from "./_use-form-group";

interface FormGroupProps<V, T> extends FormGroupOptions<V, T> {
  label?: ReactNode
  help?: ReactNode
  // Only the user can not change it: the group is read and checked as always. To leave it out do not render it.
  disabled?: boolean
  // The inputs have names without the name of the group: "amount", not "price.amount".
  children: ReactNode
}

// A few inputs that give one value: { amount, currency } -> Money. Groups can be inside other groups.
export function FormGroup<V, T = V>({ label, help, disabled, children, ...props }: FormGroupProps<V, T>) {
  const { ref, fullName, context, handlers, giveHeld, error } = useFormGroup("FormGroup", props)
  useEffect(giveHeld)
  return (
    <Fieldset.Root ref={ref} name={fullName} disabled={disabled} invalid={!!error} {...handlers}>
      {label && <Fieldset.Legend>{label}</Fieldset.Legend>}
      {help && <Fieldset.HelperText>{help}</Fieldset.HelperText>}
      <FormContext value={context}><Fieldset.Content>{children}</Fieldset.Content></FormContext>
      <GroupError error={error} />
    </Fieldset.Root>
  )
}

function GroupError({ error }: { error?: MessageDescriptor }) {
  const { t } = useLingui()

  if (!error) return null
  return <Fieldset.ErrorText>{t(error)}</Fieldset.ErrorText>
}
