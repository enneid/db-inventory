import { Button, HStack, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormText } from "app-components/form";
import { notBlank } from "app-libs/validators";
import { DepartmentModel } from "app-services/cruds/department-cruds";

type DepartmentValues = Pick<DepartmentModel, "code" | "name">

export interface DepartmentFormProps {
  // initial values, read only when the form appears
  values: Partial<DepartmentValues>
  isSaving: boolean
  error: Error | null
  onSave: (values: DepartmentValues) => void
  cancelTo: string
}

// shared by draft and edit
export function DepartmentForm({ values, isSaving, error, onSave, cancelTo }: DepartmentFormProps) {
  return (
    <Form onSubmit={onSave}>
      <Stack gap="4">
        {error && <ErrorMessage error={error}><Trans>Could not save the department</Trans></ErrorMessage>}
        <FormText required name="code" label={<Trans>Code</Trans>} defaultValue={values.code} maxLength={50} validate={notBlank()} />
        <FormText required name="name" label={<Trans>Name</Trans>} defaultValue={values.name} maxLength={50} validate={notBlank()} />
        <HStack>
          <Button type="submit" size="sm" loading={isSaving}><Trans>Save</Trans></Button>
          <Button asChild size="sm" variant="outline"><Link to={cancelTo}><Trans>Cancel</Trans></Link></Button>
        </HStack>
      </Stack>
    </Form>
  )
}
