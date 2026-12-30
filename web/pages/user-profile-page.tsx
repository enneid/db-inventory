import { Heading, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { PasswordForm } from "app-components/password-form";
import { AuthService } from "app-services/auth-service";
import { useService } from "app-web/registry";

function useUserProfilePage() {
  const { data: user } = useService(AuthService).useCurrentUser()
  return { user }
}

export function UserProfilePage() {
  const { user } = useUserProfilePage()
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg"><Trans>Change password</Trans></Heading>
      <PasswordForm userId={user.id} />
    </Stack>
  )
}
