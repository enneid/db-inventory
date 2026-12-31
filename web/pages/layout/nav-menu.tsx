import { Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useCan } from "app-components/guard";
import { NavItem } from "app-components/layout";
import { userDepartment } from "app-libs/roles";
import { departmentGuards } from "app-pages/admin/departments";
import { userGuards } from "app-pages/admin/users";
import { resourceGuards } from "app-pages/resources";

// only the pages the user can open
export function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  const can = useCan(userDepartment)
  return (
    <Stack as="nav" gap="1">
      {can(resourceGuards.index) && <NavItem to="/resources" onNavigate={onNavigate}><Trans>Resources</Trans></NavItem>}
      <NavItem to="/entries" onNavigate={onNavigate}><Trans>History</Trans></NavItem>
      {can(departmentGuards.index) && <NavItem to="/admin/departments" onNavigate={onNavigate}><Trans>Departments</Trans></NavItem>}
      {can(userGuards.index) && <NavItem to="/admin/users" onNavigate={onNavigate}><Trans>Users</Trans></NavItem>}
    </Stack>
  )
}
