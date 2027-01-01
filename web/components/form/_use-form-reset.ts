import { RefObject, useEffect, useRef } from "react";

// Calls back when the form around the element is reset, before the browser changes its elements. Always the callback from the last render.
export function useFormReset(ref: RefObject<{ form: HTMLFormElement | null }>, callback: () => void) {
  const latest = useRef(callback)
  useEffect(() => { latest.current = callback })

  useEffect(() => {
    const form = ref.current?.form
    const reset = () => latest.current()
    // capture: before the listeners of Chakra, see FormCheckbox
    form?.addEventListener("reset", reset, true)
    return () => form?.removeEventListener("reset", reset, true)
  }, [ref])
}
