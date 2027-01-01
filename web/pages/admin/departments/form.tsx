import { useMemo, useRef, useState } from "react";
import { Alert, Box, Button, HStack, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { isEqual } from "lodash";
import { Link } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { Form, FormText } from "app-components/form";
import { notBlank } from "app-libs/validators";
import { DepartmentModel } from "app-services/cruds/department-cruds";
import { DepartmentDefinitions } from "app-services/resource-validator";
import { apiErrors, DefinitionsField } from "./definitions";

type DepartmentValues = Pick<DepartmentModel, "code" | "name" | "definitions">

export interface DepartmentFormProps {
  // Initial values, read only when the form appears. Definitions: undefined in a new department, null when they can not be read.
  values: Partial<DepartmentValues>
  isSaving: boolean
  error: Error | null
  // definitions only when they were changed
  onSave: (values: DepartmentValues) => void
  cancelTo: string
}

const NO_DEFINITIONS: DepartmentDefinitions = { types: [], parameters: {} }

function useDepartmentForm({ values, error, onSave }: Pick<DepartmentFormProps, "values" | "error" | "onSave">) {
  // the page can load the department again while the user edits it
  const [initial] = useState(() => values.definitions === undefined ? NO_DEFINITIONS : values.definitions)
  const [isReplacing, setReplacing] = useState(false)
  // Did the user change anything there. Comparing is not enough: an input can change a saved text by itself (spaces, new lines).
  const isTouched = useRef(false)
  const touch = () => { isTouched.current = true }
  const [sent, setSent] = useState<DepartmentDefinitions>()

  const submit = ({ definitions, ...rest }: DepartmentValues) => {
    setSent(definitions)
    // without this a new name would also write the optional fields, which the API adds when it reads the definitions
    const isChanged = definitions && (isReplacing || isTouched.current) && !isEqual(definitions, initial)
    onSave(isChanged ? { ...rest, definitions } : rest)
  }
  const errors = useMemo(() => apiErrors("definitions", error, sent), [error])
  return { definitions: isReplacing ? NO_DEFINITIONS : initial, replace: () => setReplacing(true), touch, errors, submit }
}

// shared by draft and edit
export function DepartmentForm({ values, isSaving, error, onSave, cancelTo }: DepartmentFormProps) {
  const { definitions, replace, touch, errors, submit } = useDepartmentForm({ values, error, onSave })
  return (
    <Form errors={errors} onSubmit={submit}>
      <Stack gap="4" css={ABOVE_BUTTONS}>
        {error && <ErrorMessage error={error}><Trans>Could not save the department</Trans></ErrorMessage>}
        <FormText required name="code" label={<Trans>Code</Trans>} defaultValue={values.code} maxLength={50} validate={notBlank()} />
        <FormText required name="name" label={<Trans>Name</Trans>} defaultValue={values.name} maxLength={50} validate={notBlank()} />
        <Definitions value={definitions} onReplace={replace} onChange={touch} />
        {/* always visible, because the definitions can be long */}
        <Box data-role="form-buttons" position="sticky" bottom="0" zIndex="docked" bg="bg" borderTopWidth="1px" py="3">
          <HStack>
            <Button type="submit" size="sm" loading={isSaving}><Trans>Save</Trans></Button>
            <Button asChild size="sm" variant="outline"><Link to={cancelTo}><Trans>Cancel</Trans></Link></Button>
          </HStack>
        </Box>
      </Stack>
    </Form>
  )
}

// The browser scrolls a focused element to the edge of the window, where the bar with the buttons would cover it.
const ABOVE_BUTTONS = { "& :is(input, select, button)": { scrollMarginBottom: "5rem" } }

interface DefinitionsProps {
  value: DepartmentDefinitions | null
  onReplace: () => void
  onChange: () => void
}

function Definitions({ value, onReplace, onChange }: DefinitionsProps) {
  if (value) return <DefinitionsField name="definitions" defaultValue={value} onChange={onChange} />
  return (
    <Alert.Root status="warning">
      <Alert.Indicator />
      <Alert.Title flex="1"><Trans>The saved resource types and parameters can not be read. They stay as they are until you enter them again.</Trans></Alert.Title>
      <Button size="xs" variant="outline" onClick={onReplace}><Trans>Enter again</Trans></Button>
    </Alert.Root>
  )
}
