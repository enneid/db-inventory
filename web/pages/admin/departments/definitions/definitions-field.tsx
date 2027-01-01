import { ReactNode, useState } from "react";
import { Badge, Tabs } from "@chakra-ui/react";
import { Plural, Trans, useLingui } from "@lingui/react/macro";
import { FormArray, FormGroup, useFormDefault } from "app-components/form";
import { DefinitionsValidator } from "app-services/definitions-validator";
import { DepartmentDefinitions, ResourceType } from "app-services/resource-validator";
import { useService } from "app-web/registry";
import { ArrayRows } from "./array-rows";
import { DefinitionCard } from "./definition-card";
import { DefinitionsValues, newParam, newType, ParamItem, toDefinitions, toValues } from "./form-values";
import { ParamField } from "./param-field";
import { definitionErrors, problemErrors } from "./rule-texts";
import { TypeField } from "./type-field";
import { TabName, useTabErrors } from "./use-tab-errors";

interface DefinitionsFieldProps {
  name: string
  // read only when the field appears
  defaultValue: DepartmentDefinitions
  onChange?: (definitions: DepartmentDefinitions) => void
}

// Definitions of a department as one value of a form. Each type and parameter is a field of its own, checked by the service;
// here only what needs all of them.
export function DefinitionsField({ name, defaultValue, onChange }: DefinitionsFieldProps) {
  const validator = useService(DefinitionsValidator)
  return (
    <FormGroup
      name={name}
      defaultValue={defaultValue}
      parse={toValues}
      transform={toDefinitions}
      validate={(definitions) => definitionErrors(definitions, validator.validate(definitions))}
      onChange={onChange}
    >
      <DefinitionsTabs />
    </FormGroup>
  )
}

function useDefinitionsTabs() {
  const { t } = useLingui()
  const validator = useService(DefinitionsValidator)
  const values = useFormDefault<DefinitionsValues>()
  // copies of what is in the inputs, for the titles, the counts and the list of parameters
  const [types, setTypes] = useState<ResourceType[]>(values.types)
  const [params, setParams] = useState<ParamItem[]>(values.parameters)
  const tabs = useTabErrors([types, params])
  const options = params.map(({ id, name }) => ({ value: id, label: name || t`(no name)` }))
  const validateParams = (items: ParamItem[]) =>
    Object.fromEntries(Object.entries(problemErrors(validator.validateParamNames(items.map(({ name }) => name))))
      .map(([index, error]) => [`${index}.name`, error]))
  return { types, setTypes, params, setParams, options, validateParams, ...tabs }
}

function DefinitionsTabs() {
  const { types, setTypes, params, setParams, options, validateParams, tab, setTab, panelProps, showInvalid, counts } = useDefinitionsTabs()
  return (
    // never lazyMount or unmountOnExit: a tab that is not in the DOM is not in the values
    <Tabs.Root value={tab} onValueChange={({ value }) => setTab(value as TabName)} onInvalidCapture={showInvalid}>
      <Tabs.List>
        <Tabs.Trigger value="types"><Trans>Resource types ({types.length})</Trans><ErrorCount count={counts.types} /></Tabs.Trigger>
        <Tabs.Trigger value="parameters"><Trans>Parameters ({params.length})</Trans><ErrorCount count={counts.parameters} /></Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content {...panelProps("types")}>
        <FormArray<ResourceType> name="types" onChange={setTypes}>
          {(content) => (
            <ArrayRows content={content} newItem={newType} addLabel={<Trans>Add type</Trans>} empty={<Trans>No resource types</Trans>}>
              {({ name }, index, { remove }) => (
                <DefinitionCard title={titleOf([types[index]?.code, types[index]?.name], <Trans>New type</Trans>)} removeLabel={<Trans>Remove type</Trans>} onRemove={remove}>
                  <TypeField name={name} params={options} />
                </DefinitionCard>
              )}
            </ArrayRows>
          )}
        </FormArray>
      </Tabs.Content>
      <Tabs.Content {...panelProps("parameters")}>
        <FormArray<ParamItem> name="parameters" validate={validateParams} onChange={setParams}>
          {(content) => (
            <ArrayRows content={content} newItem={newParam} addLabel={<Trans>Add parameter</Trans>} empty={<Trans>No parameters</Trans>}>
              {({ name, item }, index, { remove }) => (
                <DefinitionCard title={titleOf([params[index]?.name], <Trans>New parameter</Trans>)} removeLabel={<Trans>Remove parameter</Trans>} onRemove={remove}>
                  <ParamField name={name} defaultValue={item} />
                </DefinitionCard>
              )}
            </ArrayRows>
          )}
        </FormArray>
      </Tabs.Content>
    </Tabs.Root>
  )
}

const titleOf = (texts: string[], empty: ReactNode): ReactNode => texts.filter(Boolean).join(" · ") || empty

function ErrorCount({ count }: { count: number }) {
  if (!count) return null
  return <Badge colorPalette="red"><Plural value={count} one="# error" other="# errors" /></Badge>
}
