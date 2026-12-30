import { ComponentProps, CSSProperties } from "react";

interface FieldAnchorProps extends Omit<ComponentProps<"input">, "type" | "value" | "readOnly" | "disabled"> {
  isEmpty: boolean
}

// Hidden only by styles: the browser does not validate inputs with type="hidden", readOnly or display: none.
const HIDDEN: CSSProperties = {
  position: "absolute", bottom: 0, left: 0, width: 1, height: 1, padding: 0, border: 0, opacity: 0, pointerEvents: "none",
}

// Invisible input that stands for a custom control: gives it a name, a place in the form, required and validate.
// The browser focuses it when the control is wrong; use onFocus to move the focus to the control.
export function FieldAnchor({ isEmpty, ...props }: FieldAnchorProps) {
  // the text only says if there is a value, which is enough for required
  return <input {...props} type="text" value={isEmpty ? "" : "filled"} onChange={ignore} tabIndex={-1} aria-hidden autoComplete="off" style={HIDDEN} />
}

const ignore = () => {}
