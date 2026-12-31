import { ReactNode } from "react";
import { Center } from "@chakra-ui/react";

// for what is shown in place of the whole layout: the login form, loading, errors
export function FullPage({ children }: { children: ReactNode }) {
  return <Center minH="100dvh" p="4">{children}</Center>
}
