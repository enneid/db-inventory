import { useState } from 'react';
import { Flex, Grid, GridItem } from '@chakra-ui/react';
import { Outlet } from 'react-router';
import { HeaderSlotContext } from 'app-components/header-content';
import { NavMenu } from 'app-components/nav-menu';
import { UserMenu } from 'app-components/user-menu';

function useLayout() {
  // state instead of a ref, so that pages render again when the element appears
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)
  return { headerSlot, setHeaderSlot }
}

export function Layout() {
  const { headerSlot, setHeaderSlot } = useLayout()
  return (
    <HeaderSlotContext value={headerSlot}>
      <Grid
          templateAreas={`"header header"
            "nav main"
            "nav footer"`}
          gridTemplateRows={'50px 1fr 30px'}
          gridTemplateColumns={'150px 1fr'}
          h='90vh'
          w='60vw'
          gap='1'
          color='blackAlpha.700'
          fontWeight='bold'
      >
          <GridItem pl='2' bg='gray.300' area={'header'}>
              <Flex h='100%' align='center' justify='space-between' pr='2'>
                  Header
                  <Flex ref={setHeaderSlot} flex='1' minW='0' align='center' gap='4' px='4' />
                  <UserMenu />
              </Flex>
          </GridItem>
          <GridItem pl='2' bg='gray.300' area={'nav'}>
              <NavMenu />
          </GridItem>
          <GridItem pl='2' bg='gray.300' area={'main'}>
              <Outlet />
          </GridItem>
          <GridItem pl='2' bg='gray.300' area={'footer'}>
              Footer
          </GridItem>
      </Grid>
    </HeaderSlotContext>
  )
}
