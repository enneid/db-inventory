import { SubmitEvent } from "react";
import { Alert, Button, Stack } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { Form, type FormErrors, FormText } from "app-components/form";
import { MAX_PASSWORD_BYTES, maxBytes } from "app-libs/validators";
import { AuthService, PasswordChange } from "app-services/auth-service";
import { RequestError } from "app-services/request-service";
import { useService } from "app-web/registry";

type PasswordValues = PasswordChange & { repeated_password: string }

const validate = ({ new_password, repeated_password }: PasswordValues): FormErrors => ({
  repeated_password: new_password === repeated_password ? undefined : msg`The passwords are different`,
})

function usePasswordForm(userId: number) {
  const auth = useService(AuthService)
  const { data: currentUser } = auth.useCurrentUser()
  const { mutate, isPending, isSuccess, error } = auth.useChangePassword(userId)
  const isOldWrong = error instanceof RequestError && error.status === 400
  const submit = ({ old_password, new_password }: PasswordValues, event: SubmitEvent<HTMLFormElement>) => {
    const element = event.currentTarget
    mutate({ old_password, new_password }, { onSuccess: () => element.reset() })
  }
  const oldError: MessageDescriptor | undefined = isOldWrong ? msg`This is not your current password` : undefined
  return { submit, isOwn: currentUser?.id === userId, isPending, isSuccess, oldError, error: isOldWrong ? null : error }
}

// The current password is needed only for your own account: an admin sets the passwords of the others without it.
export function PasswordForm({ userId }: { userId: number }) {
  const { submit, isOwn, isPending, isSuccess, oldError, error } = usePasswordForm(userId)
  return (
    <Form validate={validate} onSubmit={submit}>
      <Stack gap="4">
        {isSuccess && <PasswordChanged />}
        {error && <ErrorMessage error={error}><Trans>Could not change the password</Trans></ErrorMessage>}
        {isOwn && <FormText required name="old_password" label={<Trans>Current password</Trans>} type="password" autoComplete="current-password" error={oldError} />}
        {/* no maxLength: it would cut a pasted password without a word */}
        <FormText required name="new_password" label={<Trans>New password</Trans>} type="password" autoComplete="new-password" validate={maxBytes(MAX_PASSWORD_BYTES)} />
        <FormText required name="repeated_password" label={<Trans>Repeat the new password</Trans>} type="password" autoComplete="new-password" />
        <Button type="submit" size="sm" alignSelf="flex-start" loading={isPending}><Trans>Save</Trans></Button>
      </Stack>
    </Form>
  )
}

function PasswordChanged() {
  return (
    <Alert.Root status="success" role="status">
      <Alert.Indicator />
      <Alert.Title><Trans>The password has been changed</Trans></Alert.Title>
    </Alert.Root>
  )
}
