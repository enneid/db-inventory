import { SubmitEvent } from "react";
import { Button, Field, HStack, Input, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { ErrorMessage } from "../../../components/error-message";
import { DepartmentModel } from "../../../services/cruds/department-cruds";

type DepartmentValues = Pick<DepartmentModel, "code" | "name">

export interface DepartmentFormProps {
  // initial values, read only when the form appears
  values: Partial<DepartmentValues>
  isSaving: boolean
  error: Error | null
  onSave: (values: DepartmentValues) => void
  cancelTo: string
}

function useDepartmentForm(onSave: DepartmentFormProps["onSave"]) {
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({ code: String(form.get("code")), name: String(form.get("name")) })
  }
  return { submit }
}

// shared by draft and edit
export function DepartmentForm({ values, isSaving, error, onSave, cancelTo }: DepartmentFormProps) {
  const { submit } = useDepartmentForm(onSave)
  return (
    <form onSubmit={submit}>
      <Stack gap="4">
        {error && <ErrorMessage error={error}><Trans>Could not save the department</Trans></ErrorMessage>}
        <Field.Root required>
          <Field.Label><Trans>Code</Trans></Field.Label>
          <Input name="code" defaultValue={values.code} maxLength={50} />
        </Field.Root>
        <Field.Root required>
          <Field.Label><Trans>Name</Trans></Field.Label>
          <Input name="name" defaultValue={values.name} maxLength={50} />
        </Field.Root>
        <HStack>
          <Button type="submit" size="sm" loading={isSaving}><Trans>Save</Trans></Button>
          <Button asChild size="sm" variant="outline"><Link to={cancelTo}><Trans>Cancel</Trans></Link></Button>
        </HStack>
      </Stack>
    </form>
  )
}
