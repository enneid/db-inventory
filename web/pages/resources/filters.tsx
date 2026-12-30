import { Trans, useLingui } from "@lingui/react/macro";
import { DepartmentFilter } from "app-components/department-filter";
import { FormText } from "app-components/form";
import { useListParams } from "app-libs/use-list-params";
import { useOwnDepartment } from "app-libs/use-own-department";

// in the header, so the inputs are compact
export function ResourceFilters() {
  const { t } = useLingui()
  const { filters } = useListParams()
  const { isAdmin } = useOwnDepartment()
  return (
    <>
      <FormText
        compact
        name="search"
        label={<Trans>Code or parameters</Trans>}
        placeholder={t`Code or parameters`}
        defaultValue={filters.search}
        transform={(text) => text.trim()}
        maxLength={100}
        autoComplete="off"
      />
      {isAdmin && <DepartmentFilter />}
    </>
  )
}
