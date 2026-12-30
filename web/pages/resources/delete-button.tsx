import { useState } from "react";
import { Button, HStack, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { useNavigate } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { useCan } from "app-components/guard";
import { ResourceCruds, ResourceModel } from "app-services/cruds/resource-cruds";
import { useService } from "app-web/registry";
import { resourceGuards } from "./guards";

function useDeleteButton({ id, department_id, status }: ResourceModel) {
  const can = useCan(() => department_id)
  const navigate = useNavigate()
  const { mutate, isPending, error } = useService(ResourceCruds).useRemove()
  const [isAsking, setIsAsking] = useState(false)
  return {
    // the API deletes only obsolete resources
    isVisible: status === "OBSOLETE" && can(resourceGuards.delete),
    isAsking,
    ask: () => setIsAsking(true),
    cancel: () => setIsAsking(false),
    remove: () => mutate(id, { onSuccess: () => navigate("..") }),
    isPending,
    error,
  }
}

export function DeleteButton({ resource }: { resource: ResourceModel }) {
  const { isVisible, isAsking, ask, cancel, remove, isPending, error } = useDeleteButton(resource)

  if (!isVisible) return null
  if (error) return <ErrorMessage error={error} onRetry={remove}><Trans>Could not delete the resource</Trans></ErrorMessage>
  if (!isAsking) return <Button size="sm" variant="outline" colorPalette="red" onClick={ask}><Trans>Delete</Trans></Button>
  return (
    <HStack>
      <Text><Trans>Delete this resource?</Trans></Text>
      <Button size="sm" colorPalette="red" onClick={remove} loading={isPending}><Trans>Yes, delete</Trans></Button>
      <Button size="sm" variant="outline" onClick={cancel} disabled={isPending}><Trans>Cancel</Trans></Button>
    </HStack>
  )
}
