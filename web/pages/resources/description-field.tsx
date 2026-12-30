import { Trans } from "@lingui/react/macro";
import { FormText } from "app-components/form";

// shared by draft and edit; empty is null
export function DescriptionField({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <FormText name="description" label={<Trans>Description</Trans>} defaultValue={defaultValue ?? undefined} transform={(text) => text.trim() || null} maxLength={500} autoComplete="off" />
  )
}
