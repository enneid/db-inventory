import { Box, Flex, useBreakpointValue } from "@chakra-ui/react";
import { Outlet } from "react-router";
import { LayoutSlots, Slot } from "app-components/layout";
import { NarrowHeader } from "./narrow-header";
import { SideMenu } from "./side-menu";
import { WideHeader } from "./wide-header";

function useLayout() {
  // ssr: false reads the width before the first render, so the other layout does not blink
  return { isWide: useBreakpointValue({ base: false, md: true }, { ssr: false }) }
}

// The main container is common for both widths: a separate one for each would lose
// an unsaved form when the width changes, for example when a tablet is turned.
export function Layout() {
  const { isWide } = useLayout()
  return (
    <LayoutSlots>
      <Flex data-role="page-container" direction="column" minH="100dvh">

        {/* ========== HEADER ========== */}
        {isWide ? <WideHeader /> : <NarrowHeader />}

        {/* ========== BODY: side menu | page ========== */}
        <Flex data-role="body-container" flex="1">
          {isWide && <SideMenu />}

          {/* minW: a wide table scrolls inside instead of making the page wider */}
          <Box data-role="main-container" as="main" flex="1" minW="0" maxW="6xl" p={isWide ? "6" : "4"}>
            <Slot name="mainTop" mb="4" />
            <Outlet /> {/* the open page, from the routes in App */}
          </Box>
        </Flex>

      </Flex>
    </LayoutSlots>
  )
}
