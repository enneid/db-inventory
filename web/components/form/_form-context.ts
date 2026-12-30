import { createContext } from "react";
import { MessageDescriptor } from "@lingui/core";

// by the name of the input: "address.city"
export type FormErrors = Record<string, MessageDescriptor>

export interface FormFieldEntry {
  // the value after transform
  read: () => unknown
  // only of a group: the browser does not validate fieldset, so Form does it
  validate?: () => FormErrors
}

// the inputs and groups from this folder, by their DOM element
export type FormFieldEntries = WeakMap<Element, FormFieldEntry>

export interface FormContextValue {
  entries: FormFieldEntries
  // found by validate of Form and FormGroup
  errors: FormErrors
  clearError: (name: string) => void
  // the user changed the value of this element
  changed: (element: Element) => void
  // of the surrounding FormGroup: "price."
  prefix: string
}

// null outside of Form: the inputs work there too
export const FormContext = createContext<FormContextValue | null>(null)
