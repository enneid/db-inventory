import { SimpleGrid } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { FormCheckbox, FormGroup, FormNumber, FormTags, FormText } from "app-components/form";
import { DefinitionsValidator, MAX_DEFINITION_NAME_LENGTH, MAX_VALUE_LENGTH } from "app-services/definitions-validator";
import { ResourceParam } from "app-services/resource-validator";
import { useService } from "app-web/registry";
import { optional, ParamItem } from "./form-values";
import { paramErrors } from "./rule-texts";

interface ParamFieldProps {
  name: string
  defaultValue: ParamItem
  onChange?: (item: ParamItem) => void
}

// what the inputs give
type RawParam = ResourceParam & { name: string }

const upper = (text: string) => text.trim().toUpperCase()

function useParamField({ defaultValue: { id } }: ParamFieldProps) {
  const validator = useService(DefinitionsValidator)
  const parse = ({ name, param }: ParamItem): RawParam => ({ name, ...param })
  const transform = ({ name, description, ...rest }: RawParam): ParamItem =>
    ({ id, name: name.trim(), param: { ...rest, description: optional(description) } })
  const validate = ({ name, param }: ParamItem) => paramErrors(param, validator.validateParam(name, param))
  return { parse, transform, validate }
}

// One parameter with its name. The value is a ParamItem, checked by the service.
export function ParamField(props: ParamFieldProps) {
  const { parse, transform, validate } = useParamField(props)
  const { name, defaultValue, onChange } = props
  return (
    <FormGroup name={name} defaultValue={defaultValue} parse={parse} transform={transform} validate={validate} onChange={onChange}>
      <SimpleGrid columns={{ base: 1, lg: 2 }} gap="4">
        <FormText required name="name" label={<Trans>Name</Trans>} maxLength={MAX_DEFINITION_NAME_LENGTH} />
        <FormText name="description" label={<Trans>Description</Trans>} />
        <FormNumber name="maxvaluelength" label={<Trans>Longest value</Trans>} help={<Trans>Number of characters</Trans>} min={1} max={MAX_VALUE_LENGTH} />
      </SimpleGrid>
      <FormCheckbox name="strict" label={<Trans>Only values from the list</Trans>} />
      <FormTags name="values" label={<Trans>Values</Trans>} help={<Trans>Enter or ; adds a value</Trans>} sanitize={upper} />
      <FormTags name="disabledvalues" label={<Trans>Disabled values</Trans>} help={<Trans>Not allowed for new resources</Trans>} sanitize={upper} />
    </FormGroup>
  )
}
