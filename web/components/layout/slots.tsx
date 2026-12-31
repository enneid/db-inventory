import { createContext, ReactNode, use, useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Flex, FlexProps } from "@chakra-ui/react";

export type SlotName = "header" | "side" | "mainTop"

type SlotElements = Partial<Record<SlotName, HTMLElement | null>>

interface LayoutSlotsValue {
  // the slots that are on the screen now
  elements: SlotElements
  setElement: (name: SlotName, element: HTMLElement | null) => void
}

const LayoutSlotsContext = createContext<LayoutSlotsValue | null>(null)

function useLayoutSlots() {
  const slots = use(LayoutSlotsContext)
  if (!slots) throw new Error("Slots work only inside LayoutSlots")
  return slots
}

function useSlotElements(): LayoutSlotsValue {
  // state instead of refs, so that the contents render again when a slot appears or moves
  const [elements, setElements] = useState<SlotElements>({})
  const setElement = useCallback((name: SlotName, element: HTMLElement | null) => {
    setElements((current) => ({ ...current, [name]: element }))
  }, [])
  return useMemo(() => ({ elements, setElement }), [elements, setElement])
}

// Connects the slots of the layout with the pages inside.
export function LayoutSlots({ children }: { children: ReactNode }) {
  return <LayoutSlotsContext value={useSlotElements()}>{children}</LayoutSlotsContext>
}

interface SlotProps extends Omit<FlexProps, "children" | "ref"> {
  name: SlotName
}

function useSlot(name: SlotName) {
  const { setElement } = useLayoutSlots()
  return useCallback((element: HTMLElement | null) => setElement(name, element), [name, setElement])
}

// The place in the layout.
export function Slot({ name, ...props }: SlotProps) {
  return <Flex data-role={`slot-${name}`} ref={useSlot(name)} minW="0" _empty={{ display: "none" }} {...props} />
}

// Shows children in a slot. They still belong to the page: they have its contexts (useCrud) and disappear with it.
export function SlotContent({ name, children }: { name: SlotName, children: ReactNode }) {
  const element = useLayoutSlots().elements[name]
  return element ? createPortal(children, element) : null
}
