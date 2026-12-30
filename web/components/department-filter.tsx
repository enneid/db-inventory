import { useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useListParams } from "app-libs/use-list-params";
import { DepartmentCruds } from "app-services/cruds/department-cruds";
import { useService } from "app-web/registry";
import { FormSelect } from "./form";

function useDepartmentFilter() {
  const { filters } = useListParams()
  const current = Number(filters.department_id) || null
  const [departmentId, setDepartmentId] = useState(current)
  const { data: departments = [] } = useService(DepartmentCruds).useIndex({ limit: -1 })
  const options = departments.map(({ id, code, name }) => ({ value: id, label: `${code} – ${name}` }))
  // there also before the list is loaded, so typing in another filter does not clear it
  if (current && !options.some(({ value }) => value === current)) options.unshift({ value: current, label: String(current) })
  return { departmentId, setDepartmentId, options }
}

// Filter department_id for ListFilters. Only for admins: others can not read the list of departments.
export function DepartmentFilter() {
  const { t } = useLingui()
  const { departmentId, setDepartmentId, options } = useDepartmentFilter()
  return (
    <FormSelect compact name="department_id" label={<Trans>Department</Trans>} placeholder={t`All departments`} options={options} value={departmentId} onChange={setDepartmentId} />
  )
}
