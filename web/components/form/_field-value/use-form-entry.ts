import { RefObject, use } from "react";
import { FormContext, FormFieldEntry } from "app-components/form/_form-context";

interface FormEntryOptions<B, V, E> extends Pick<FormFieldEntry, "validate" | "flush"> {
  ref: RefObject<E>
  // value of the DOM element, before transform
  read?: (element: E) => B
  convert: (raw: B) => V
  isCorrect: (raw: B) => boolean
}

// The only place where an input tells Form and the groups around what its value is.
// raw: the value from the last render, or a newer one that is not rendered yet. An input with read has it in its element.
// Publish after each render too, because transform and validate can change.
export function useFormEntry<B, V, E extends Element>({ ref, read, convert, validate, isCorrect, flush }: FormEntryOptions<B, V, E>) {
  const form = use(FormContext)
  return (raw: B) => {
    const readRaw = () => read ? read(ref.current) : raw
    form?.entries.set(ref.current, {
      read: () => convert(readRaw()),
      validate,
      isCorrect: () => isCorrect(readRaw()),
      flush,
    })
  }
}
