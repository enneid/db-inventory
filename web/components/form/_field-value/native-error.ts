import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";

// Without the error from validate, which the browser gets after the render. A disabled input is checked too.
export function isNativelyCorrect(element: HTMLInputElement | HTMLSelectElement): boolean {
  if (element.matches(":disabled")) return !nativeError(element)
  const { valueMissing, badInput, rangeUnderflow, rangeOverflow, stepMismatch, typeMismatch, patternMismatch, tooLong, tooShort } = element.validity
  return !(valueMissing || badInput || rangeUnderflow || rangeOverflow || stepMismatch || typeMismatch || patternMismatch || tooLong || tooShort)
}

// What the browser would say about required, min, max and step, if the input was not disabled. The browser never checks
// a disabled one, so a copy is asked, which is outside of the form and its disabled groups.
export function nativeError(element: HTMLInputElement | HTMLSelectElement): MessageDescriptor | undefined {
  const copy = element.cloneNode(true) as typeof element
  copy.disabled = false
  copy.value = element.value
  if (copy instanceof HTMLInputElement) copy.checked = (element as HTMLInputElement).checked

  const { valid, valueMissing, rangeUnderflow, rangeOverflow } = copy.validity
  const { min, max } = copy as HTMLInputElement
  if (valid) return undefined
  if (valueMissing) return msg`This value is required`
  if (rangeUnderflow) return msg`The lowest allowed value is ${min}`
  if (rangeOverflow) return msg`The highest allowed value is ${max}`
  return msg`This value is not correct`
}
