import { use } from "react";
import { get } from "lodash";
import { FormContext } from "./_form-context";

// What the surrounding form or group started with, after parse; with a name only that part. For a component that shows
// it also outside the inputs, e.g. in a title. It is not what the user typed.
export function useFormDefault<T>(name?: string): T {
  const { defaults } = use(FormContext)
  return (name ? get(defaults, name) : defaults) as T
}
