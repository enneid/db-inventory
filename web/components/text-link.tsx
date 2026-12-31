import { ReactNode } from "react";
import { Link as ChakraLink } from "@chakra-ui/react";
import { Link } from "react-router";

// a link inside a text or a table, visible as a link; for navigation that looks like a button use <Button asChild>
export function TextLink({ to, children }: { to: string, children: ReactNode }) {
  return <ChakraLink asChild variant="underline" colorPalette="blue"><Link to={to}>{children}</Link></ChakraLink>
}
