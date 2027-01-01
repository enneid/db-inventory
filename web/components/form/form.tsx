import { ChangeEvent, ComponentProps, SubmitEvent, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { FormContext, FormContextValue, FormErrors, FormFieldEntries } from "./_form-context";
import { filterErrors, flushChanges, foundErrors, namesAround, namesOf, readValues, validateEntries } from "./_read-values";

// T: what the inputs give, V: what validate and onSubmit get. They are the same without transform.
interface FormProps<V, T = V> extends Omit<ComponentProps<"form">, "onSubmit" | "onChange" | "onReset" | "defaultValue"> {
  // What the form starts with, in the form that onSubmit gets. The inputs take their values from it by their names.
  // Read only when the form appears, and by reset.
  defaultValue?: NoInfer<V>
  // The opposite of transform: makes of the value an object for the inputs. Called once.
  parse?: (values: NoInfer<V>) => T
  // changes the whole object before validate and onSubmit
  transform?: (values: T) => V
  // Returns errors by the names of the inputs, or nothing; with any error onSubmit is not called.
  // It runs after required, min and validate of the inputs and groups.
  validate?: (values: NoInfer<V>) => FormErrors | null | undefined | void
  // Found after sending, by the API. Shown like the ones from validate, also only until the input changes.
  // Each new object is shown once, so do not create it on each render.
  errors?: FormErrors | null
  // the event is for the pressed button (nativeEvent.submitter) and the form element
  onSubmit: (values: V, event: SubmitEvent<HTMLFormElement>) => void
}

type FormOptions<V, T> = Pick<FormProps<V, T>, "ref" | "defaultValue" | "parse" | "transform" | "validate" | "errors" | "onSubmit">

function useForm<V, T>({ ref, defaultValue, parse, transform, validate, errors: givenErrors, onSubmit }: FormOptions<V, T>) {
  const formRef = useRef<HTMLFormElement>(null)
  useImperativeHandle(ref, () => formRef.current)
  const [defaults] = useState(() => defaultValue != null && parse ? parse(defaultValue) : defaultValue)
  const [entries] = useState<FormFieldEntries>(() => new WeakMap())
  const [errors, setErrors] = useState<FormErrors>({})
  const [attempt, setAttempt] = useState(0)
  // names of the inputs and groups that show their errors themselves
  const [ownNames, setOwnNames] = useState<string[]>([])

  // true when there is an error
  const show = (found: FormErrors) => {
    setErrors(found)
    setOwnNames(namesOf(formRef.current, entries))
    const isRejected = Object.keys(found).length > 0
    if (isRejected) setAttempt((attempt) => attempt + 1)
    return isRejected
  }
  useEffect(() => { if (givenErrors) show(foundErrors(givenErrors)) }, [givenErrors])

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    flushChanges(form, entries)
    if (show(validateEntries(form, entries))) return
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
  const context: FormContextValue = { entries, errors, attempt, clearError, changed, prefix: "", defaults }
  return { formRef, context, otherErrors, submit, change, reset }
}

// Builds the object from the inputs inside: FormText, FormNumber... and plain <input>, <select>, <textarea>.
// A name with dots makes a nested object: "address.city". The types are only declared: tsc does not compare them with the inputs.
export function Form<V, T = V>({ ref, defaultValue, parse, transform, validate, errors, onSubmit, children, ...props }: FormProps<V, T>) {
  const { formRef, context, otherErrors, submit, change, reset } = useForm({ ref, defaultValue, parse, transform, validate, errors, onSubmit })
  return (
    <FormContext value={context}>
      <form {...props} ref={formRef} onSubmit={submit} onChange={change} onReset={reset}>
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
