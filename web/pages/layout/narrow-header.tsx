import { Box, Flex } from "@chakra-ui/react";
import { HomeLink, Slot, UserMenu } from "app-components/layout";
import { NavDrawer } from "./nav-drawer";

// two rows; the menu with the pages is in the drawer
export function NarrowHeader() {
  return (
    <Box data-role="header-container" as="header" position="sticky" top="0" zIndex="docked" bg="bg" borderBottomWidth="1px" px="4" py="2">

      {/* ---------- row 1: menu, name, user ---------- */}
      <Flex data-role="header-main-row" align="center" gap="3">
        <NavDrawer />
        <HomeLink />
        <UserMenu />
      </Flex>

      {/* ---------- row 2: controls of the page ---------- */}
      <Slot name="header" align="center" gap="4" mt="3" />

    </Box>
  )
}
