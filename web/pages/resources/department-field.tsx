import { Text } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { Trans, useLingui } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { FormField, FormSelect } from "app-components/form";
import { useOwnDepartment } from "app-libs/use-own-department";
import { DepartmentCruds } from "app-services/cruds/department-cruds";
import { useService } from "app-web/registry";

interface DepartmentFieldProps {
  value: number | null
  onChange: (id: number | null) => void
  error?: MessageDescriptor
}

export function DepartmentField(props: DepartmentFieldProps) {
  const { isAdmin, departmentCode } = useOwnDepartment()

  // only admins can read the list of departments
  if (isAdmin) return <DepartmentSelect {...props} />
  return (
    <FormField label={<Trans>Department</Trans>} error={props.error}>
      <Text>{departmentCode}</Text>
    </FormField>
  )
}

function useDepartments() {
  const { data: departments = [], isLoadingError, error, refetch } = useService(DepartmentCruds).useIndex({ limit: -1 })
  return { departments, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

function DepartmentSelect({ value, onChange, error: fieldError }: DepartmentFieldProps) {
  const { t } = useLingui()
  const { departments, error, retry } = useDepartments()

  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the departments</Trans></ErrorMessage>
  return (
    <FormSelect
      required
      name="department_id"
      label={<Trans>Department</Trans>}
      error={fieldError}
      placeholder={t`Select a department`}
      options={departments.map(({ id, code, name }) => ({ value: id, label: `${code} – ${name}` }))}
      value={value}
      onChange={onChange}
    />
  )
}
