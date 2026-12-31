import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";

// Simple validators with parameters, for `validate` of the form components:
//
//   <FormText name="password" label="Password" validate={maxBytes(MAX_PASSWORD_BYTES)} />
//   <FormText name="code" label="Code" validate={all(notBlank(), maxBytes(10))} />
//
// Each returns a function that says what is wrong, or nothing. The API checks the same (app/schemes/fields.py).
export type Validator<V> = (value: V) => MessageDescriptor | undefined

// limits of the API
export const MAX_PASSWORD_BYTES = 72
export const MAX_AMOUNT = 2_147_483_647

// `required` of an input accepts spaces
export const notBlank = (): Validator<string> =>
  (value) => value?.trim() ? undefined : msg`This value is required`

// bytes, not characters: "ą" takes two
export const maxBytes = (max: number): Validator<string> =>
  (value) => new TextEncoder().encode(value ?? "").length > max ? msg`This value is too long` : undefined

// an empty input (null) is a matter of `required`
export const maxNumber = (max: number): Validator<number | null> =>
  (value) => value > max ? msg`The highest value is ${max}` : undefined

// the first problem found
export const all = <V>(...validators: Validator<V>[]): Validator<V> =>
  (value) => {
    for (const validate of validators) {
      const problem = validate(value)
      if (problem) return problem
    }
    return undefined
  }
