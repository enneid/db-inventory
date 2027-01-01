import { KeyboardEvent, use, useRef } from "react";
import { MessageDescriptor } from "@lingui/core";
import { FormContext } from "app-components/form/_form-context";
import { useFieldError } from "./use-field-error";
import { useFormEntry } from "./use-form-entry";
import { useInputValue } from "./use-input-value";
import { ChangeStrategy } from "app-components/form/change-strategies";

// B: what the input gives by itself, V: what onChange gets. They are the same without transform.
// V comes only from transform, so a wrong type in validate or onChange is an error.
export interface ValueProps<B, V = B> {
  // changes the value before validate and onChange; it runs on each render, so it has to be pure
  transform?: (value: B) => V
  // The opposite of transform: makes of defaultValue, or of the value given to Form or FormGroup, what the input shows.
  // It has to be pure too. Not called for null, which gives an empty input.
  parse?: (value: NoInfer<V>) => B
  // V when there is parse, or else B. Without it the value is taken by the name from defaultValue of the surrounding group or form.
  defaultValue?: B | NoInfer<V>
  // returns what is wrong (msg macro), or nothing; a wrong value stops the form from being sent
  validate?: (value: NoInfer<V>) => MessageDescriptor | null | undefined | void
  onChange?: (value: NoInfer<V>) => void
  // When onChange is called: immediately (default), onLeave, afterPause(300). The form itself always has the present value.
  changeOn?: ChangeStrategy
}

export interface FieldValueOptions<B, V, E extends Element> extends ValueProps<B, V> {
  name: string
  // undefined when the input is not controlled
  value: B | undefined
  // of an input without any default value
  initial: B
  // value of the DOM element, before transform; without it the last value given to change
  read?: (element: E) => B
  // instead of the rules of the browser, when the element gets the value only after a render
  isMissing?: (value: B) => boolean
  // from the page, e.g. found by the API
  error?: MessageDescriptor
}

// Shared by the inputs of this folder. It only connects the parts: the value, the errors and what the form reads.
export function useFieldValue<B, V, E extends HTMLInputElement | HTMLSelectElement>({ name, value, initial, read, isMissing, defaultValue, parse, transform, validate, onChange, changeOn, error }: FieldValueOptions<B, V, E>) {
  const ref = useRef<E>(null)
  const form = use(FormContext)
  const fullName = (form?.prefix ?? "") + name
  const convert = (raw: B) => (transform ? transform(raw) : raw) as V

  const publish = useFormEntry<B, V, E>({
    ref, read, convert,
    // input and errors are created below: these functions are called only after the render
    validate: () => errors.validateDisabled(),
    isCorrect: (raw) => errors.isCorrect(raw),
    flush: () => input.strategy.flush(),
  })
  const input = useInputValue<B, V, E>({
    ref, name, value, initial, read, defaultValue, parse, changeOn, publish,
    onChange: (raw) => onChange?.(convert(raw)),
    onPageChange: () => form.clearError(fullName),
  })
  const errors = useFieldError<B, V, E>({ ref, fullName, current: input.current, convert, validate, isMissing, error })

  const leave = () => {
    errors.touch()
    input.strategy.leave()
  }
  const keyDown = (event: KeyboardEvent) => { if (isEnter(event)) input.strategy.enter() }
  return {
    value: input.current,
    // for the DOM element, undefined when it is not controlled
    controlledValue: input.isControlled ? input.current : undefined,
    // for the DOM element, only when it is not controlled
    defaultValue: input.isControlled ? undefined : input.initial,
    change: input.change,
    enter: input.strategy.enter,
    error: errors.error,
    inputProps: { ref, name: fullName, onBlur: leave, onInvalid: errors.touch, onKeyDown: keyDown },
  }
}

// not the one that only ends a composed character, or makes a new line
export const isEnter = (event: KeyboardEvent) =>
  event.key === "Enter" && !event.nativeEvent.isComposing && !(event.target instanceof HTMLTextAreaElement)

