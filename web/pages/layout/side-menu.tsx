import { Box } from "@chakra-ui/react";
import { Slot } from "app-components/layout";
import { NavMenu } from "./nav-menu";

// the menu on a wide screen; on a narrow one it is in NavDrawer
export function SideMenu() {
  return (
    <Box data-role="side-menu-container" as="aside" w="44" flexShrink="0" bg="bg.subtle" borderRightWidth="1px" p="2">
      <NavMenu />
      <Slot name="side" direction="column" mt="4" />
    </Box>
  )
}
