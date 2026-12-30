import { Button, Table } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";

// last cell of a row in ResourceList; the header row needs an empty Table.ColumnHeader for it
export function EditCell({ to }: { to: string }) {
  return (
    <Table.Cell textAlign="end">
      <Button asChild size="xs" variant="outline"><Link to={to}><Trans>Edit</Trans></Link></Button>
    </Table.Cell>
  )
}
