import { Button, HStack, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useService } from "../registry";
import { AuthService } from "../services/auth-service";

function useUserMenu() {
  const auth = useService(AuthService)
  const { data: user } = auth.useCurrentUser()
  const { mutate, isPending } = auth.useLogout()
  return { username: user?.username, isPending, logout: () => mutate() }
}

export function UserMenu() {
  const { username, isPending, logout } = useUserMenu()
  return (
    <HStack>
      <Text>{username}</Text>
      <Button size="xs" variant="outline" onClick={logout} loading={isPending}><Trans>Log out</Trans></Button>
    </HStack>
  )
}
