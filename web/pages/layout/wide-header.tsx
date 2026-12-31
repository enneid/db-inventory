import { Flex } from "@chakra-ui/react";
import { HomeLink, Slot, UserMenu } from "app-components/layout";

// one row: name | controls of the page | user
export function WideHeader() {
  return (
    <Flex data-role="header-container" as="header" position="sticky" top="0" zIndex="docked" bg="bg" borderBottomWidth="1px" align="center" gap="3" px="4" py="2">

      {/* w: the controls start where the page does, next to the side menu */}
      <HomeLink w="40" />

      {/* ---------- controls of the page ---------- */}
      <Slot name="header" flex="1" align="center" gap="4" />

      {/* ---------- user ---------- */}
      <UserMenu />

    </Flex>
  )
}
