import { Trans, useLingui } from "@lingui/react/macro";
import { DepartmentFilter } from "app-components/department-filter";
import { FormSelect, FormText } from "app-components/form";
import { useListParams } from "app-libs/use-list-params";
import { useOwnDepartment } from "app-libs/use-own-department";
import { OPERATION_TEXTS } from "./operation-texts";

// in the header, so the inputs are compact
export function EntryFilters() {
  const { t } = useLingui()
  const { filters } = useListParams()
  const { isAdmin } = useOwnDepartment()
  return (
    <>
      <FormText
        compact
        name="search"
        label={<Trans>Resource or user</Trans>}
        placeholder={t`Resource or user`}
        defaultValue={filters.search}
        transform={(text) => text.trim()}
        maxLength={100}
        autoComplete="off"
      />
      <FormSelect
        compact
        name="operation"
        label={<Trans>Operation</Trans>}
        placeholder={t`All operations`}
        options={Object.entries(OPERATION_TEXTS).map(([value, text]) => ({ value, label: t(text) }))}
        defaultValue={filters.operation}
      />
      {isAdmin && <DepartmentFilter />}
    </>
  )
}
