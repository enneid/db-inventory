import { Link as ChakraLink, LinkProps } from "@chakra-ui/react";
import { Link } from "react-router";

export function HomeLink(props: Omit<LinkProps, "asChild" | "children">) {
  return <ChakraLink asChild fontWeight="semibold" fontSize="lg" flexShrink="0" {...props}><Link to="/">Inventory</Link></ChakraLink>
}
