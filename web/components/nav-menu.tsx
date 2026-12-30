import { ReactNode } from "react";
import { Button, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { NavLink } from "react-router";

export function NavMenu() {
  return (
    <Stack as="nav" gap="1" py="2" pr="2">
      <NavItem to="/"><Trans>Home</Trans></NavItem>
      <NavItem to="/resources"><Trans>Resources</Trans></NavItem>
      <NavItem to="/admin/departments"><Trans>Departments</Trans></NavItem>
      <NavItem to="/admin/users"><Trans>Users</Trans></NavItem>
    </Stack>
  )
}

// NavLink sets aria-current on the link of the open page, and _currentPage styles it
function NavItem({ to, children }: { to: string, children: ReactNode }) {
  return (
    <Button asChild variant="ghost" size="sm" justifyContent="flex-start" _currentPage={{ bg: "gray.100" }}>
      <NavLink to={to}>{children}</NavLink>
    </Button>
  )
}
