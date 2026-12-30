
// Reads one value of the form; the type of the value is the type of the field.
export type FieldReader<V> = (form: FormData, name: string) => V

// A reader for each field of T, or a nested map when the field is an object.
// tsc reports missing fields and wrong types.
export type FormFields<T> = { [K in keyof T]-?: FieldReader<T[K]> | NestedFields<T[K]> }

type NestedFields<V> = V extends readonly unknown[] | Date ? never : V extends object ? FormFields<V> : never

export const textField: FieldReader<string> = (form, name) => String(form.get(name) ?? "")

// undefined when empty, so JSON leaves it out
export const optionalTextField: FieldReader<string | undefined> = (form, name) => textField(form, name) || undefined

// NaN when empty, so an empty field is not mistaken for 0
export const numberField: FieldReader<number> = (form, name) => Number(form.get(name) || NaN)

// null when empty, e.g. a select with "nothing" as an option
export const nullableNumberField: FieldReader<number | null> = (form, name) => form.get(name) ? numberField(form, name) : null

// A checkbox is sent only when it is checked; "false" is for a select or radio buttons.
export const boolField: FieldReader<boolean> = (form, name) => !["", "false"].includes(String(form.get(name) ?? ""))

// for keys not known in advance: inputs named "params.species", "params.woodsize" -> { species, woodsize }
export const recordField: FieldReader<Record<string, string>> = (form, name) => {
  const prefix = `${name}.`
  const entries = [...form].filter(([key]) => key.startsWith(prefix))
  return Object.fromEntries(entries.map(([key, value]) => [key.slice(prefix.length), String(value)]))
}

// const FIELDS: FormFields<Person> = { name: textField, address: { city: textField } }
// readForm(event.currentTarget, FIELDS) // Person
// The inputs of a nested map have names with a dot: "address.city".
export function readForm<T>(element: HTMLFormElement, fields: FormFields<T>): T {
  return readFields(new FormData(element), fields, "")
}

function readFields<T>(form: FormData, fields: FormFields<T>, prefix: string): T {
  const entries = Object.entries<FieldReader<unknown> | FormFields<unknown>>(fields).map(([key, field]) => {
    const name = prefix + key
    return [key, typeof field === "function" ? field(form, name) : readFields(form, field, `${name}.`)]
  })
  return Object.fromEntries(entries)
}
