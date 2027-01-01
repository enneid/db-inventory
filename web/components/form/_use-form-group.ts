import { ChangeEvent, KeyboardEvent, use, useEffect, useRef } from "react";
import { MessageDescriptor } from "@lingui/core";
import { FormContext, FormContextValue, FormErrors } from "./_form-context";
import { foundErrors, isContentCorrect, isFocusIn, readValues } from "./_read-values";
import { isEnter } from "./_field-value";
import { useFormReset } from "./_use-form-reset";
import { useLinkedDefaults } from "./_use-linked-defaults";
import { ChangeStrategy } from "./change-strategies";
import { useChangeStrategy } from "./use-change-strategy";

// T: object from the inputs inside, V: value of the group. They are the same without transform.
export interface FormGroupOptions<V, T> {
  name: string
  // from the page, e.g. found by the API
  error?: MessageDescriptor
  // It has to be pure: it runs before onChange, before validate and again when the values are read.
  transform?: (values: T) => V
  // What the group starts with, in the form that transform gives. The inputs inside take their values from it by their names.
  // Read only when the group appears, and by form.reset(). Without it the value comes from the surrounding group or form.
  defaultValue?: NoInfer<V>
  // In place of defaultValue, with onChange: connects the group with an object of the page in both directions. When the page
  // gives a value with another content than the last one from onChange, the inputs show it, without onChange. It has to be a new
  // object, and a new record needs a new key. parse and transform have to be opposites: what is added or sorted only by
  // transform is not shown. Plain inputs do not get it, and an input with value of its own belongs to the page.
  // V comes also from it, because onChange can be the setter of useState, which takes a function too.
  value?: V
  // The opposite of transform: makes of the value an object for the inputs. Not for null or undefined.
  // Called once, so it can make ids; with value for each new one, and then it has to give always the same.
  parse?: (value: NoInfer<V>) => T
  // Returns errors by the names used inside the group ("amount"); "" is the group itself.
  // It runs when the form is sent and all inputs inside are correct.
  // After an error it runs also when anything inside changes or the group renders, to hide what was corrected.
  validate?: (value: V) => FormErrors | null | undefined | void
  // Called when anything inside changes, also when the value is not correct yet: transform can get null from an empty number.
  onChange?: (value: V) => void
  // When onChange is called: immediately (default), onLeave, afterPause(300). Leaving is about any input inside.
  // Only for onChange of this group, not of the inputs and groups inside.
  changeOn?: ChangeStrategy
  // onChange gets only values that could be sent: without errors of the inputs and groups inside, and of validate.
  // A change made while something is wrong is given later, when the value becomes correct.
  onlyValid?: boolean
}

// The logic of a fieldset with a value of its own; component is only for the message.
export function useFormGroup<V, T>(component: string, { name, error, value: givenValue, defaultValue, parse, transform, validate, onChange, changeOn, onlyValid }: FormGroupOptions<V, T>) {
  const ref = useRef<HTMLFieldSetElement>(null)
  const form = use(FormContext)
  if (!form) throw new Error(`${component} "${name}" has to be inside Form`)
  const { entries, errors, clearError } = form
  const fullName = form.prefix + name
  const prefix = `${fullName}.`

  const { defaults, update, agreements, accept } = useLinkedDefaults<V, T>({ name, value: givenValue, defaultValue, parse })
  // names of the errors that validate of this group found when the form was sent
  const ownErrors = useRef<string[]>([])

  const read = () => {
    const values = readValues(ref.current, entries, prefix) as T
    return (transform ? transform(values) : values) as V
  }
  const check = (value: V): FormErrors => {
    const found = validate ? foundErrors(validate(value)) : {}
    return Object.fromEntries(Object.entries(found).map(([inner, error]) => [inner ? prefix + inner : fullName, error]))
  }
  const isCorrect = (value: V) => !Object.keys(check(value)).length
  // onlyValid stopped a change: it is given when the value becomes correct, also when the page corrects it
  const isHeld = useRef(false)
  const give = () => {
    if (!onChange) return
    isHeld.current = !!onlyValid && !(isContentCorrect(ref.current, entries) && isCorrect(read()))
    if (isHeld.current) return
    const value = read()
    if (accept(value)) onChange(value)
  }
  // There is no event when the page corrects something. Call it in an effect, after the ones that report changes by the user.
  const giveHeld = () => { if (isHeld.current) give() }
  const strategy = useChangeStrategy(give, changeOn)
  const flush = () => {
    strategy.flush()
    giveHeld()
  }

  // set after each render, because transform and validate can change
  useEffect(() => {
    const validateNow = () => {
      const found = check(read())
      ownErrors.current = Object.keys(found)
      return found
    }
    entries.set(ref.current, { read, validate: validateNow, isCorrect: () => isCorrect(read()), flush })
  })
  useEffect(() => () => clearError(fullName), [clearError, fullName])

  // An error can be about one input and depend on another, so it can be corrected in any of them.
  const clearCorrected = () => {
    if (!ownErrors.current.length || !isContentCorrect(ref.current, entries)) return
    const left = Object.keys(check(read()))
    ownErrors.current.filter((name) => !left.includes(name)).forEach(clearError)
    ownErrors.current = ownErrors.current.filter((name) => left.includes(name))
  }
  // The page can correct a value too, e.g. of a disabled input, and there is no event then. After the effects of the inputs inside.
  useEffect(clearCorrected)

  // form.reset() does not call onChange, also the one that waits
  useFormReset(ref, () => {
    strategy.cancel()
    isHeld.current = false
  })

  const change = (element: Element) => {
    clearCorrected()
    // the strategy decides about the new change, and it has also the earlier one
    isHeld.current = false
    strategy.change()
    if (!isFocusIn(element)) strategy.settle()
  }
  // custom controls have no DOM event, so they come this way
  const changed = (element: Element) => {
    change(element)
    form.changed(element)
  }
  const context: FormContextValue = { ...form, prefix, changed, defaults, update, agreements }
  const handlers = {
    // an input without a name, e.g. the one where a new tag is typed, is not a part of the value
    onChange: (event: ChangeEvent<HTMLFieldSetElement>) => { if ((event.target as Element as HTMLInputElement).name) change(event.target) },
    onBlur: strategy.leave,
    onKeyDown: (event: KeyboardEvent) => { if (isEnter(event)) strategy.enter() },
  }
  return { ref, fullName, context, handlers, giveHeld, error: errors[fullName] || error }
}
