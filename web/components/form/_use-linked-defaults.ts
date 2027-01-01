import { use, useMemo, useState } from "react";
import { get, isEqual } from "lodash";
import { FormContext, PageUpdate } from "./_form-context";
import { FormGroupOptions } from "./_use-form-group";

interface Link<V, T> {
  // as it came the last time; only to notice another object
  given: V | undefined
  // what the page and the group agree on: given by the page, or by onChange
  known: V | undefined
  // known after parse, for the inputs
  defaults: T | V | undefined
  // the last change by the page, and not by the user
  update: PageUpdate
}

// What the inputs of a group start with, and with value also what they have to show later.
// A new value from the page is either what onChange gave a moment ago (or its copy), and then the inputs already show it,
// or a change from outside. Each input compares its own part, so the change does not disturb typing in another one.
export function useLinkedDefaults<V, T>({ name, value, defaultValue, parse }: Pick<FormGroupOptions<V, T>, "name" | "value" | "defaultValue" | "parse">) {
  const form = use(FormContext)
  const isLinked = value !== undefined
  const own = isLinked ? value : defaultValue
  const given = (own === undefined ? get(form?.defaults, name) : own) as V | undefined
  const toInputs = (value: V | undefined) => value != null && parse ? parse(value) : value

  const [link, setLink] = useState<Link<V, T>>(() => {
    const defaults = toInputs(given)
    return { given, known: given, defaults, update: { previous: defaults } }
  })
  const [ownAgreements] = useState(() => new Set<() => void>())
  // Without value here or around the first one stays: parse is called once, because it can make ids.
  const around = isLinked || defaultValue !== undefined ? undefined : form
  const outer = around?.update
  let present = link
  if ((isLinked || outer) && given !== link.given) {
    present = isEqual(given, link.known) ? { ...link, given } : { given, known: given, defaults: toInputs(given), update: { previous: link.defaults } }
    setLink(present)
  }

  // the part of this group in the update of the one around
  const outerUpdate = useMemo(() => outer && { previous: toInputs(get(outer.previous, name)) }, [outer])

  return {
    defaults: present.defaults,
    update: isLinked ? present.update : outerUpdate,
    agreements: isLinked ? ownAgreements : around?.agreements,
    // The user changed the value. False when the page knows it already.
    accept: (value: V) => {
      if (!isLinked) return true
      ownAgreements.forEach((agree) => agree())
      if (isEqual(value, present.known)) return false
      const defaults = toInputs(value)
      setLink((link) => ({ ...link, known: value, defaults }))
      return true
    },
  }
}
