import { Trans, useLingui } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { FormSelect } from "app-components/form";
import { useService } from "app-web/registry";
import { DepartmentCruds } from "app-services/cruds/department-cruds";

interface DepartmentSelectProps {
  currentId?: number | null
  currentCode?: string | null
}

function useDepartmentSelect({ currentId, currentCode }: DepartmentSelectProps) {
  const { data: departments = [], isLoadingError, error, refetch } = useService(DepartmentCruds).useIndex({ limit: -1 })
  const options = departments.map(({ id, code, name }) => ({ value: id, label: `${code} – ${name}` }))
  // the current department is there also before the list is loaded, so saving never clears it by accident
  if (currentId && !options.some(({ value }) => value === currentId)) {
    options.unshift({ value: currentId, label: currentCode ?? String(currentId) })
  }
  return { options, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function DepartmentSelect(props: DepartmentSelectProps) {
  const { t } = useLingui()
  const { options, error, retry } = useDepartmentSelect(props)
  return (
    <>
      <FormSelect
        name="department_id"
        label={<Trans>Department</Trans>}
        placeholder={t`No department`}
        options={options}
        defaultValue={props.currentId}
      />
      {error && <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the departments</Trans></ErrorMessage>}
    </>
  )
}
