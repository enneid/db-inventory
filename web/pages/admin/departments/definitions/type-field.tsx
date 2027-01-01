import { SimpleGrid } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { FormCheckbox, FormGroup, FormNumber, FormText, SelectOption } from "app-components/form";
import { DefinitionsValidator, MAX_DEFINITION_NAME_LENGTH, MAX_TYPE_CODE_LENGTH } from "app-services/definitions-validator";
import { ResourceType } from "app-services/resource-validator";
import { useService } from "app-web/registry";
import { optional } from "./form-values";
import { RequiredField } from "./required-field";
import { problemErrors } from "./rule-texts";

interface TypeFieldProps {
  name: string
  // required has ids of the parameters; without it the value comes from the surrounding array
  defaultValue?: ResourceType
  // all parameters of the department, by id
  params: SelectOption<string>[]
  onChange?: (type: ResourceType) => void
}

// the inputs give the same object, with texts as they were typed
const toType = ({ code, name, description, unit, ...rest }: ResourceType): ResourceType =>
  ({ ...rest, code: code.trim().toUpperCase(), name: name.trim(), description: optional(description), unit: optional(unit) })

// One resource type. The value is a ResourceType, checked by the service.
export function TypeField({ name, defaultValue, params, onChange }: TypeFieldProps) {
  const validator = useService(DefinitionsValidator)
  return (
    <FormGroup name={name} defaultValue={defaultValue} transform={toType} validate={(type) => problemErrors(validator.validateType(type))} onChange={onChange}>
      <SimpleGrid columns={{ base: 1, lg: 2 }} gap="4">
        <FormText required name="code" label={<Trans>Code</Trans>} help={<Trans>A part of the code of a resource</Trans>} maxLength={MAX_TYPE_CODE_LENGTH} />
        <FormText required name="name" label={<Trans>Name</Trans>} maxLength={MAX_DEFINITION_NAME_LENGTH} />
        <FormText name="description" label={<Trans>Description</Trans>} />
        <FormText name="unit" label={<Trans>Unit</Trans>} />
        <FormNumber name="minimalunit" label={<Trans>Smallest amount</Trans>} min={1} />
      </SimpleGrid>
      <FormCheckbox name="disposable" label={<Trans>Used up, not returned</Trans>} />
      <RequiredField name="required" params={params} />
    </FormGroup>
  )
}
