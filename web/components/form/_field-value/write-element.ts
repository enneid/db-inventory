type InputElement = HTMLInputElement | HTMLSelectElement

const textOf = (value: unknown) => value == null ? "" : String(value)
const isCheckbox = (element: InputElement) => element.type === "checkbox"

// The opposite of reading the value of an element. React does it only for controlled inputs.
export function writeValue(element: InputElement, value: unknown) {
  if (isCheckbox(element)) (element as HTMLInputElement).checked = value === true
  else element.value = textOf(value)
}

// What form.reset() of the browser goes back to. React keeps there what a select or a checkbox had at the beginning.
export function writeDefault(element: InputElement, value: unknown) {
  if (element instanceof HTMLSelectElement) {
    for (const option of element.options) option.defaultSelected = option.value === textOf(value)
  } else if (isCheckbox(element)) element.defaultChecked = value === true
  else element.defaultValue = textOf(value)
}
