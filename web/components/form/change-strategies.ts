// When onChange is called after something happened in an input, a group or any other component.
// A strategy is a simple function, so a page can have one of its own. It has no state: useChangeStrategy keeps what waits.

// change: there is a new value, also after each key or arrow; leave: the focus went away; enter: the user pressed Enter
export type ChangeSignal = "change" | "leave" | "enter"

export interface ChangeActions {
  // Calls onChange with the last value, or does nothing when no change waits.
  emit: () => void
  // Emits after this time; the next call starts to count again.
  wait: (ms: number) => void
}

export type ChangeStrategy = (signal: ChangeSignal, actions: ChangeActions) => void

// after each change; the default one
export const immediately: ChangeStrategy = (signal, { emit }) => {
  if (signal === "change") emit()
}

// when the user leaves the input or presses Enter
export const onLeave: ChangeStrategy = (signal, { emit }) => {
  if (signal !== "change") emit()
}

// when the user stops for a moment; leaving and Enter do not wait
export const afterPause = (ms: number): ChangeStrategy => (signal, { emit, wait }) => {
  if (signal === "change") wait(ms)
  else emit()
}
