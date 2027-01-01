import { RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChangeStrategy, immediately } from "./change-strategies";

export interface ChangeStrategyControls<A extends unknown[]> {
  // a new value, which waits until the strategy emits it; only the last one is kept
  change: (...args: A) => void
  leave: () => void
  enter: () => void
  // For a change without the focus (a button, Safari does not focus a clicked checkbox): there will be no leave after it.
  // Does nothing when the strategy waits for the time.
  settle: () => void
  // calls back at once, if anything waits
  flush: () => void
  // forgets what waits
  cancel: () => void
}

interface Latest<A extends unknown[]> {
  callback?: (...args: A) => void
  strategy: ChangeStrategy
}

function createControls<A extends unknown[]>(latest: RefObject<Latest<A>>): ChangeStrategyControls<A> {
  let waiting: A | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const stopTimer = () => {
    clearTimeout(timer)
    timer = undefined
  }
  const cancel = () => {
    stopTimer()
    waiting = null
  }
  const flush = () => {
    const args = waiting
    // before the callback, which can make the next change
    cancel()
    if (args) latest.current.callback?.(...args)
  }
  const wait = (ms: number) => {
    stopTimer()
    timer = setTimeout(flush, ms)
  }
  const send = (signal: Parameters<ChangeStrategy>[0]) => latest.current.strategy(signal, { emit: flush, wait })
  const leave = () => send("leave")
  return {
    change: (...args) => {
      waiting = args
      send("change")
    },
    leave,
    enter: () => send("enter"),
    settle: () => { if (waiting && timer === undefined) leave() },
    flush,
    cancel,
  }
}

// Calls back when the strategy says so, always the callback from the last render. The result is the same object in each render.
// What waits is forgotten when the component disappears: it could be about a record that is not on the page any more.
export function useChangeStrategy<A extends unknown[]>(callback: ((...args: A) => void) | undefined, strategy: ChangeStrategy = immediately): ChangeStrategyControls<A> {
  const latest = useRef<Latest<A>>({ callback, strategy })
  // before all useEffect, where FormArray reports its changes to the groups around
  useLayoutEffect(() => { latest.current = { callback, strategy } })
  const [controls] = useState(() => createControls(latest))
  useEffect(() => controls.cancel, [controls])
  return controls
}
