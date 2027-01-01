import { createContext } from "react";
import { MessageDescriptor } from "@lingui/core";

// by the name of the input: "address.city"
export type FormErrors = Record<string, MessageDescriptor>

export interface FormFieldEntry {
  // the value after transform
  read: () => unknown
  // what the browser does not check: groups, and inputs that are disabled
  validate?: () => FormErrors
  // Only asks, and about the present value: what the browser knows from validate is from the last render.
  // Of a group: only its own validate, so ask first what is inside.
  isCorrect: () => boolean
  // calls onChange that still waits
  flush: () => void
}

// the inputs and groups from this folder, by their DOM element
export type FormFieldEntries = WeakMap<Element, FormFieldEntry>

// The page changed the value of a group: each time a new object. An input shows its part of defaults when it is different in previous.
export interface PageUpdate {
  // What the group had before, in the form of defaults. Not the earlier defaults: the page can correct a value in the same
  // render in which the user changed it.
  previous: unknown
}

export interface FormContextValue {
  entries: FormFieldEntries
  // found by validate of Form and FormGroup
  errors: FormErrors
  // how many times the form was not sent because of them
  attempt: number
  clearError: (name: string) => void
  // the user changed the value of this element
  changed: (element: Element) => void
  // of the surrounding FormGroup: "price."
  prefix: string
  // from defaultValue of the surrounding Form, FormGroup or FormArray, after parse; by the names used inside
  defaults?: unknown
  // Only inside a group or an array with value
  update?: PageUpdate
  // Called when that group or array gives its value to the page: FormArray remembers which row was at which place.
  agreements?: Set<() => void>
}

// null outside of Form: the inputs work there too
export const FormContext = createContext<FormContextValue | null>(null)
