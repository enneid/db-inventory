// What the inputs of this library have in common: the value, its errors and what the form reads.
// Internal: a page uses it through FormText, FormNumber... or useCustomValue. The only file to import from outside this folder.
//
//   const input = useFieldValue({ name, value, initial: "", read: (element: HTMLInputElement) => element.value, ...props })
//   <Input {...input.inputProps} value={input.controlledValue} defaultValue={input.defaultValue} onChange={(event) => input.change(event.target.value)} />
//
// Inside, useFieldValue connects three parts:
//   use-input-value.ts   what the input shows, and what changes it: the user, the page, form.reset(); with write-element.ts
//   use-field-error.ts   is the value correct, and when to show that it is not; with native-error.ts
//   use-form-entry.ts    publish: tells Form and the groups around what the value is
export { isEnter, useFieldValue, type FieldValueOptions, type ValueProps } from "./use-field-value";
