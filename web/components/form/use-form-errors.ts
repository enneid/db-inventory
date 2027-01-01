import { use } from "react";
import { FormContext } from "./_form-context";

// The errors of a group, an array or an input, with everything inside it. The name is relative to the surrounding group.
export function useFormErrors(name: string) {
  const { errors, attempt, prefix } = use(FormContext)
  const fullName = prefix + name
  return {
    // full, like in the DOM
    names: Object.keys(errors).filter((other) => other === fullName || other.startsWith(`${fullName}.`)),
    // grows each time the form is not sent because of any error, also outside this name
    attempt,
  }
}
