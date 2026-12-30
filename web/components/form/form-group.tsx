import { ReactNode, use, useEffect, useRef } from "react";
import { Fieldset } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { FormContext, FormContextValue, FormErrors } from "./_form-context";
import { foundErrors, readValues } from "./_read-values";

// T: object from the inputs inside, V: value of the group. They are the same without transform.
interface FormGroupProps<V, T> {
  name: string
  label?: ReactNode
  help?: ReactNode
  // from the page, e.g. found by the API
  error?: MessageDescriptor
  // a disabled group is not in the values
  disabled?: boolean
  // It has to be pure: it runs before onChange, before validate and again when the values are read.
  transform?: (values: T) => V
  // Returns errors by the names used inside the group ("amount"); "" is the group itself.
  // It runs when the form is sent and all inputs inside are correct.
  validate?: (value: V) => FormErrors | null | undefined | void
  // Called when anything inside changes, also when the value is not correct yet: transform can get null from an empty number.
  onChange?: (value: V) => void
  // The inputs have names without the name of the group: "amount", not "price.amount".
  children: ReactNode
}

function useFormGroup<V, T>({ name, error, transform, validate, onChange }: Pick<FormGroupProps<V, T>, "name" | "error" | "transform" | "validate" | "onChange">) {
  const ref = useRef<HTMLFieldSetElement>(null)
  const form = use(FormContext)
  if (!form) throw new Error(`FormGroup "${name}" has to be inside Form`)
  const { entries, errors, clearError } = form
  const fullName = form.prefix + name
  const prefix = `${fullName}.`

  const read = () => {
    const values = readValues(ref.current, entries, prefix) as T
    return (transform ? transform(values) : values) as V
  }
  // set after each render, because transform and validate can change
  useEffect(() => {
    const check = () => {
      const found = validate ? foundErrors(validate(read())) : {}
      return Object.fromEntries(Object.entries(found).map(([inner, error]) => [inner ? prefix + inner : fullName, error]))
    }
    entries.set(ref.current, { read, validate: check })
  })
  useEffect(() => () => clearError(fullName), [clearError, fullName])

  const change = () => onChange?.(read())
  // custom controls have no DOM event, so they come this way
  const changed = (element: Element) => {
    change()
    form.changed(element)
  }
  const context: FormContextValue = { ...form, prefix, changed }
  return { ref, fullName, context, change, error: errors[fullName] || error }
}

// A few inputs that give one value: { amount, currency } -> Money. Groups can be inside other groups.
export function FormGroup<V, T = V>({ label, help, disabled, children, ...props }: FormGroupProps<V, T>) {
  const { ref, fullName, context, change, error } = useFormGroup(props)
  return (
    <Fieldset.Root ref={ref} name={fullName} disabled={disabled} invalid={!!error} onChange={change}>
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
