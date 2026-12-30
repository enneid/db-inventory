import { Button, HStack, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormSelect, FormText } from "app-components/form";
import { USER_ROLES, UserModel } from "app-services/cruds/user-cruds";
import { DepartmentSelect } from "./department-select";

type UserValues = Pick<UserModel, "username" | "role" | "department_id" | "password">

export interface UserFormProps {
  // initial values, read only when the form appears
  values: Partial<UserModel>
  isSaving: boolean
  error: Error | null
  onSave: (values: UserValues) => void
  cancelTo: string
  // the API takes a password only for a new user
  withPassword?: boolean
}

// shared by draft and edit
export function UserForm({ values, isSaving, error, onSave, cancelTo, withPassword }: UserFormProps) {
  return (
    <Form onSubmit={onSave}>
      <Stack gap="4">
        {error && <ErrorMessage error={error}><Trans>Could not save the user</Trans></ErrorMessage>}
        <FormText required name="username" label={<Trans>Username</Trans>} defaultValue={values.username} maxLength={50} autoComplete="off" />
        {withPassword && <PasswordField />}
        <RoleSelect current={values.role} />
        <DepartmentSelect currentId={values.department_id} currentCode={values.department_code} />
        <HStack>
          <Button type="submit" size="sm" loading={isSaving}><Trans>Save</Trans></Button>
          <Button asChild size="sm" variant="outline"><Link to={cancelTo}><Trans>Cancel</Trans></Link></Button>
        </HStack>
      </Stack>
    </Form>
  )
}

function PasswordField() {
  return (
    <FormText required name="password" label={<Trans>Password</Trans>} type="password" autoComplete="new-password" />
  )
}

function RoleSelect({ current }: { current?: string }) {
  // a role from outside the list stays selected, so saving does not change it
  const roles = !current || USER_ROLES.includes(current) ? USER_ROLES : [current, ...USER_ROLES]
  return (
    <FormSelect
      required
      name="role"
      label={<Trans>Role</Trans>}
      options={roles.map((role) => ({ value: role, label: role }))}
      defaultValue={current}
    />
  )
}
