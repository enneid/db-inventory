import { SubmitEvent } from "react";
import { Button, Heading, HStack, Stack, Text } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormNumber, FormText } from "app-components/form";
import { useCan } from "app-components/guard";
import { MAX_AMOUNT, maxNumber } from "app-libs/validators";
import { OperationData, ResourceCruds, ResourceModel, ResourceOperation } from "app-services/cruds/resource-cruds";
import { RequestError } from "app-services/request-service";
import { useService } from "app-web/registry";
import { resourceGuards } from "./guards";

const OPERATION_TEXTS: Record<ResourceOperation, MessageDescriptor> = {
  push: msg`Add`,
  pop: msg`Take`,
  set: msg`Set`,
}
// in the order of the buttons
const OPERATIONS: ResourceOperation[] = ["push", "pop", "set"]

function useOperationForm({ id, department_id }: ResourceModel) {
  const can = useCan(() => department_id)
  const { mutate, isPending, variables, error } = useService(ResourceCruds).useOperation()
  const submit = (data: OperationData, event: SubmitEvent<HTMLFormElement>) => {
    const element = event.currentTarget
    // the button that was pressed
    const operation = (event.nativeEvent.submitter as HTMLButtonElement).value as ResourceOperation
    mutate({ id, operation, data }, { onSuccess: () => element.reset() })
  }
  return { operations: OPERATIONS.filter((operation) => can(resourceGuards[operation])), submit, error, failed: error ? variables.operation : null, running: isPending ? variables.operation : null }
}

// changes the amount, only of an active resource
export function OperationForm({ resource }: { resource: ResourceModel }) {
  const { operations, submit, error, failed, running } = useOperationForm(resource)

  if (!operations.length) return null
  if (resource.status !== "ACTIVE") return <Text><Trans>Only an active resource can be added and taken</Trans></Text>
  return (
    <Form onSubmit={submit}>
      <Stack gap="4">
        <Heading as="h3" size="md"><Trans>Change the amount</Trans></Heading>
        {error && <OperationError error={error} operation={failed} />}
        <FormNumber required name="amount" label={<Trans>Amount</Trans>} min={0} validate={maxNumber(MAX_AMOUNT)} />
        {/* an empty comment is not sent */}
        <FormText name="message" label={<Trans>Comment</Trans>} transform={(text) => text || undefined} maxLength={500} />
        <HStack>
          {operations.map((operation) => <OperationButton key={operation} operation={operation} running={running} />)}
        </HStack>
      </Stack>
    </Form>
  )
}

function OperationButton({ operation, running }: { operation: ResourceOperation, running: ResourceOperation | null }) {
  const { t } = useLingui()
  return (
    <Button
      type="submit"
      value={operation}
      size="sm"
      variant={operation === "set" ? "outline" : "solid"}
      disabled={running !== null}
      loading={running === operation}
    >
      {t(OPERATION_TEXTS[operation])}
    </Button>
  )
}

function OperationError({ error, operation }: { error: Error, operation: ResourceOperation }) {
  // with what is there already
  if (error instanceof RequestError && error.status === 409 && operation === "push") return <ErrorMessage><Trans>There would be too much of this resource</Trans></ErrorMessage>
  if (error instanceof RequestError && error.status === 409) return <ErrorMessage><Trans>There is not enough of this resource</Trans></ErrorMessage>
  // somebody has just changed the status
  if (error instanceof RequestError && error.status === 423) return <ErrorMessage><Trans>Only an active resource can be added and taken</Trans></ErrorMessage>
  return <ErrorMessage error={error}><Trans>Could not change the amount</Trans></ErrorMessage>
}
