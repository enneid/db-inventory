import { createContext, ReactNode, use } from "react";
import { createPortal } from "react-dom";

// element in the header of Layout that pages can fill
export const HeaderSlotContext = createContext<HTMLElement | null>(null)

// Shows children in the header. They still belong to the page: they have its contexts (useCrud) and disappear with it.
export function HeaderContent({ children }: { children: ReactNode }) {
  const slot = use(HeaderSlotContext)
  return slot && createPortal(children, slot)
}
