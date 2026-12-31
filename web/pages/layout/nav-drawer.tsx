import { useState } from "react";
import { CloseButton, Drawer, IconButton, Portal } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Slot } from "app-components/layout";
import { NavMenu } from "./nav-menu";

function useNavDrawer() {
  const [isOpen, setIsOpen] = useState(false)
  return { isOpen, setIsOpen, close: () => setIsOpen(false) }
}

// The menu on a narrow screen: the button ☰ and the panel it opens. On a wide one it is in SideMenu.
export function NavDrawer() {
  const { t } = useLingui()
  const { isOpen, setIsOpen, close } = useNavDrawer()
  return (
    <Drawer.Root placement="start" size="xs" open={isOpen} onOpenChange={({ open }) => setIsOpen(open)}>
      <Drawer.Trigger asChild>
        <IconButton size="sm" variant="ghost" aria-label={t`Menu`}>☰</IconButton>
      </Drawer.Trigger>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header><Drawer.Title><Trans>Menu</Trans></Drawer.Title></Drawer.Header>
            <Drawer.Body>
              <NavMenu onNavigate={close} />
              <Slot name="side" direction="column" mt="4" />
            </Drawer.Body>
            <Drawer.CloseTrigger asChild><CloseButton size="sm" aria-label={t`Close`} /></Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  )
}
