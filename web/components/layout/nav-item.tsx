import { ReactNode } from "react";
import { Button } from "@chakra-ui/react";
import { NavLink } from "react-router";

// NavLink sets aria-current on the link of the open page, and _currentPage styles it
export function NavItem({ to, onNavigate, children }: { to: string, onNavigate?: () => void, children: ReactNode }) {
  return (
    <Button asChild variant="ghost" size="sm" justifyContent="flex-start" w="full" _currentPage={{ bg: "bg.emphasized" }}>
      <NavLink to={to} onClick={onNavigate}>{children}</NavLink>
    </Button>
  )
}
