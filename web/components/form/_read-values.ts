import { has, set } from "lodash";
import { FormErrors, FormFieldEntries } from "./_form-context";
import { numberOf } from "./_number-of";

type InputElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const isInput = (element: Element): element is InputElement =>
  element.matches("select, textarea, input:not([type=submit], [type=button], [type=reset], [type=image])")

const nameOf = (element: Element) => (element as InputElement).name

// A plain input that is disabled, or is in a plain disabled fieldset, has no value, like in the browser.
// For the components of this folder disabled is only a matter of the look: they are always read and checked.
function isLeftOut(element: Element, entries: FormFieldEntries): boolean {
  if (entries.has(element)) return false
  if ((element as InputElement).disabled) return true
  for (let fieldset = element.closest("fieldset"); fieldset; fieldset = fieldset.parentElement?.closest("fieldset")) {
    if (fieldset.disabled && !entries.has(fieldset)) return true
  }
  return false
}

// Object from the inputs of a form or of a group. The names in the object do not have the prefix of the group.
export function readValues(container: HTMLFormElement | HTMLFieldSetElement, entries: FormFieldEntries, prefix = ""): object {
  const values = {}
  let group: Element | null = null
  // elements has the inputs from any depth, and a fieldset before what is inside
  for (const element of container.elements) {
    // already read by the group
    if (group?.contains(element)) continue
    const entry = entries.get(element)
    if (!(entry || isInput(element)) || !nameOf(element) || isLeftOut(element, entries)) continue
    if (entry && element instanceof HTMLFieldSetElement) group = element

    const name = nameOf(element)
    const path = (name.startsWith(prefix) ? name.slice(prefix.length) : name).split(".")
    // one group of radio buttons has many elements: only the checked one counts, null when there is none
    if (element instanceof HTMLInputElement && element.type === "radio" && !element.checked) {
      if (!has(values, path)) set(values, path, null)
      continue
    }
    set(values, path, entry ? entry.read() : readPlain(element as InputElement))
  }
  return values
}

// the same types as in FormText, FormNumber and FormCheckbox
function readPlain(element: InputElement): unknown {
  if (element instanceof HTMLSelectElement && element.multiple) return Array.from(element.selectedOptions, (option) => option.value)
  if (element instanceof HTMLInputElement) {
    switch (element.type) {
      case "checkbox": return element.checked
      case "number":
      case "range": return numberOf(element)
      case "file": return Array.from(element.files)
    }
  }
  return element.value
}

// Errors that the browser does not find: of the groups and of disabled inputs, the inner ones first. A group with an error inside is not checked: its value would be wrong too.
export function validateEntries(form: HTMLFormElement, entries: FormFieldEntries): FormErrors {
  const errors: FormErrors = {}
  for (const element of Array.from(form.elements).reverse()) {
    const validate = entries.get(element)?.validate
    if (!validate) continue
    if (Object.keys(errors).some((name) => isWithin(name, nameOf(element)))) continue
    Object.assign(errors, validate())
  }
  return errors
}

// Is everything inside correct now, also the groups. Inner ones first: validate of a group gets only correct values.
export const isContentCorrect = (group: HTMLFieldSetElement, entries: FormFieldEntries) =>
  Array.from(group.elements).reverse().every((element) => {
    const entry = entries.get(element)
    return entry ? entry.isCorrect() : (element as InputElement).validity.valid
  })

// Calls onChange of what still waits, before the form is sent. Inner ones first, like the events.
export const flushChanges = (form: HTMLFormElement, entries: FormFieldEntries) =>
  Array.from(form.elements).reverse().forEach((element) => entries.get(element)?.flush())

// Will leaving the element end the waiting of onChange? The control of an anchor is next to it, and a whole array has no focus.
export const isFocusIn = (element: Element) =>
  !(element instanceof HTMLFieldSetElement) && !!element.parentElement?.contains(document.activeElement)

const isWithin = (name: string, group: string) => name === group || name.startsWith(`${group}.`)

// names of the inputs and groups that show their errors themselves
export const namesOf = (form: HTMLFormElement, entries: FormFieldEntries) =>
  Array.from(form.elements).filter((element) => entries.has(element)).map(nameOf)

// the element and the groups around it
export function namesAround(element: Element): string[] {
  const names = [nameOf(element)]
  for (let group = element.parentElement?.closest("fieldset"); group; group = group.parentElement?.closest("fieldset")) names.push(group.name)
  return names
}

export function filterErrors(errors: FormErrors, keep: (name: string) => boolean): FormErrors {
  return Object.fromEntries(Object.entries(errors).filter(([name]) => keep(name)))
}

// Result of validate, without { name: undefined }, which is handy there: { name: isWrong ? msg`...` : undefined }
export function foundErrors(result: FormErrors | null | undefined | void): FormErrors {
  return Object.fromEntries(Object.entries(result || {}).filter(([, error]) => !!error))
}
