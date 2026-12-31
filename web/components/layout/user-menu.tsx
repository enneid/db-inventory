import { Button, Menu, Portal, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { useService } from "app-web/registry";
import { AuthService } from "app-services/auth-service";

function useUserMenu() {
  const auth = useService(AuthService)
  const { data: user } = auth.useCurrentUser()
  const { mutate, isPending } = auth.useLogout()
  return { username: user?.username, isPending, logout: () => mutate() }
}

// the name of the user, which opens the list of what they can do with their account
export function UserMenu() {
  const { username, isPending, logout } = useUserMenu()
  return (
    <Menu.Root positioning={{ placement: "bottom-end" }}>
      <Menu.Trigger asChild>
        <Button size="xs" variant="outline" ml="auto" minW="0" flexShrink="1" loading={isPending}>
          <Text as="span" truncate>{username}</Text>
          <span aria-hidden>▾</span>
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Item value="password" asChild><Link to="/profile"><Trans>Change password</Trans></Link></Menu.Item>
            <Menu.Item value="logout" onSelect={logout}><Trans>Log out</Trans></Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  )
}
