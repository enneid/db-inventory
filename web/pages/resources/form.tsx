import { useState } from "react";
import { Button, HStack, Stack } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { Trans } from "@lingui/react/macro";
import { Link } from "react-router";
import { ErrorMessage } from "app-components/error-message";
import { Form, type FormErrors, FormNumber } from "app-components/form";
import { MAX_AMOUNT, maxNumber } from "app-libs/validators";
import { useOwnDepartment } from "app-libs/use-own-department";
import { DepartmentCruds } from "app-services/cruds/department-cruds";
import { NewResource, ResourceModel } from "app-services/cruds/resource-cruds";
import { ResourceProblem, ResourceValidator } from "app-services/resource-validator";
import { useService } from "app-web/registry";
import { DepartmentField } from "./department-field";
import { DescriptionField } from "./description-field";
import { RULE_TEXTS } from "./rule-texts";
import { TypeFields } from "./type-fields";

// error of the API, already translated and split by the page
export interface ResourceFormError {
  message: string
  // shown under the fields
  problems: ResourceProblem[]
}

export interface ResourceFormProps {
  // initial values, read only when the form appears
  values: Partial<ResourceModel>
  isSaving: boolean
  error: ResourceFormError | null
  onSave: (values: NewResource) => void
  cancelTo: string
}

// The department is not always a field of the form, so it is added from the state.
// The inputs of params are named "params.type", "params.species"...
type FormValues = Omit<NewResource, "department_id">

function useResourceForm({ error, onSave }: Pick<ResourceFormProps, "error" | "onSave">) {
  const { departmentId: ownDepartmentId } = useOwnDepartment()
  const validator = useService(ResourceValidator)
  const [departmentId, setDepartmentId] = useState(ownDepartmentId)
  const [typeName, setTypeName] = useState<string | null>(null)
  const definitions = useService(DepartmentCruds).useDefinitions(departmentId)
  const type = definitions.data && validator.findType(definitions.data, typeName)

  // each department has its own types
  const selectDepartment = (id: number | null) => {
    setDepartmentId(id)
    setTypeName(null)
  }
  // before sending; the errors go to the inputs by their names
  const validate = ({ params }: FormValues): FormErrors => {
    const problems = validator.validate(definitions.data, params)
    return Object.fromEntries(problems.map(({ param, rule }) => [`params.${param}`, RULE_TEXTS[rule]]))
  }
  const submit = (values: FormValues) => onSave({ ...values, department_id: departmentId })

  // found by the API
  const errorOf = (param: string): MessageDescriptor | undefined => {
    const problem = error?.problems.find((problem) => problem.param === param)
    return problem && RULE_TEXTS[problem.rule]
  }
  return { departmentId, selectDepartment, definitions, type, typeName, setTypeName, validate, submit, errorOf, canSave: !!type }
}

export function ResourceForm({ values, isSaving, error, onSave, cancelTo }: ResourceFormProps) {
  const { departmentId, selectDepartment, definitions, type, typeName, setTypeName, validate, submit, errorOf, canSave } = useResourceForm({ error, onSave })
  return (
    <Form validate={validate} onSubmit={submit}>
      <Stack gap="4">
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
        <DepartmentField value={departmentId} onChange={selectDepartment} error={errorOf("department_id")} />
        <TypeFields query={definitions} type={type} typeName={typeName} onTypeChange={setTypeName} errorOf={errorOf} />
        <FormNumber required name="amount" label={<><Trans>Amount</Trans>{type?.unit && ` (${type.unit})`}</>} min={0} validate={maxNumber(MAX_AMOUNT)} defaultValue={values.amount} />
        <DescriptionField defaultValue={values.description} />
        <HStack>
          <Button type="submit" size="sm" loading={isSaving} disabled={!canSave}><Trans>Save</Trans></Button>
          <Button asChild size="sm" variant="outline"><Link to={cancelTo}><Trans>Cancel</Trans></Link></Button>
        </HStack>
      </Stack>
    </Form>
  )
}
