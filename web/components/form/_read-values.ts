import { has, set } from "lodash";
import { FormErrors, FormFieldEntries } from "./_form-context";
import { numberOf } from "./_number-of";

type InputElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const isInput = (element: Element): element is InputElement =>
  element.matches("select, textarea, input:not([type=submit], [type=button], [type=reset], [type=image])")

const nameOf = (element: Element) => (element as InputElement).name

// Object from the inputs of a form or of a group. The names in the object do not have the prefix of the group.
export function readValues(container: HTMLFormElement | HTMLFieldSetElement, entries: FormFieldEntries, prefix = ""): object {
  const values = {}
  let group: Element | null = null
  // elements has the inputs from any depth, and a fieldset before what is inside
  for (const element of container.elements) {
    // already read by the group
    if (group?.contains(element)) continue
    const entry = entries.get(element)
    if (!(entry || isInput(element)) || !nameOf(element) || element.matches(":disabled")) continue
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

// Errors of the groups, the inner ones first. A group with an error inside is not checked: its value would be wrong too.
export function validateGroups(form: HTMLFormElement, entries: FormFieldEntries): FormErrors {
  const errors: FormErrors = {}
  for (const element of Array.from(form.elements).reverse()) {
    const validate = entries.get(element)?.validate
    if (!validate || element.matches(":disabled")) continue
    if (Object.keys(errors).some((name) => isWithin(name, nameOf(element)))) continue
    Object.assign(errors, validate())
  }
  return errors
}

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
