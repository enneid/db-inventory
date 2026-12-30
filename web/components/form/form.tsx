import { ChangeEvent, ComponentProps, SubmitEvent, useCallback, useState } from "react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { FormContext, FormContextValue, FormErrors, FormFieldEntries } from "./_form-context";
import { filterErrors, foundErrors, namesAround, namesOf, readValues, validateGroups } from "./_read-values";

// T: what the inputs give, V: what validate and onSubmit get. They are the same without transform.
interface FormProps<V, T = V> extends Omit<ComponentProps<"form">, "onSubmit" | "onChange" | "onReset"> {
  // changes the whole object before validate and onSubmit
  transform?: (values: T) => V
  // Returns errors by the names of the inputs, or nothing; with any error onSubmit is not called.
  // It runs after required, min and validate of the inputs and groups.
  validate?: (values: NoInfer<V>) => FormErrors | null | undefined | void
  // the event is for the pressed button (nativeEvent.submitter) and the form element
  onSubmit: (values: V, event: SubmitEvent<HTMLFormElement>) => void
}

function useForm<V, T>({ transform, validate, onSubmit }: Pick<FormProps<V, T>, "transform" | "validate" | "onSubmit">) {
  const [entries] = useState<FormFieldEntries>(() => new WeakMap())
  const [errors, setErrors] = useState<FormErrors>({})
  // names of the inputs and groups that show their errors themselves
  const [ownNames, setOwnNames] = useState<string[]>([])

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    // true when there is an error
    const show = (found: FormErrors) => {
      setErrors(found)
      setOwnNames(namesOf(form, entries))
      return Object.keys(found).length > 0
    }

    if (show(validateGroups(form, entries))) return
    const read = readValues(form, entries) as T
    const values = (transform ? transform(read) : read) as V
    if (show(foundErrors(validate?.(values)))) return
    onSubmit(values, event)
  }
  // An error disappears when its input changes, or anything in its group; the ones without an input when anything changes.
  const changed = (element: Element) => {
    const names = namesAround(element)
    setErrors((errors) => filterErrors(errors, (name) => ownNames.includes(name) && !names.includes(name)))
  }
  const change = (event: ChangeEvent<HTMLFormElement>) => changed(event.target)
  const reset = () => setErrors({})
  const clearError = useCallback((name: string) => {
    setErrors((errors) => name in errors ? filterErrors(errors, (other) => other !== name) : errors)
  }, [])
  const otherErrors = Object.values(filterErrors(errors, (name) => !ownNames.includes(name)))
  const context: FormContextValue = { entries, errors, clearError, changed, prefix: "" }
  return { context, otherErrors, submit, change, reset }
}

// Builds the object from the inputs inside: FormText, FormNumber... and plain <input>, <select>, <textarea>.
// A name with dots makes a nested object: "address.city". The types are only declared: tsc does not compare them with the inputs.
export function Form<V, T = V>({ transform, validate, onSubmit, children, ...props }: FormProps<V, T>) {
  const { context, otherErrors, submit, change, reset } = useForm({ transform, validate, onSubmit })
  return (
    <FormContext value={context}>
      <form {...props} onSubmit={submit} onChange={change} onReset={reset}>
        {otherErrors.map((error) => <OtherError key={error.id} error={error} />)}
        {children}
      </form>
    </FormContext>
  )
}

// of a plain input, or of the whole form
function OtherError({ error }: { error: MessageDescriptor }) {
  const { t } = useLingui()
  return <ErrorMessage>{t(error)}</ErrorMessage>
}
