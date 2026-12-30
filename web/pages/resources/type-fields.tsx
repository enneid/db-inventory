import { Spinner, Text } from "@chakra-ui/react";
import { MessageDescriptor } from "@lingui/core";
import { Trans, useLingui } from "@lingui/react/macro";
import { UseQueryResult } from "@tanstack/react-query";
import { ErrorMessage } from "app-components/error-message";
import { FormSelect } from "app-components/form";
import { DepartmentDefinitions, ResourceType } from "app-services/resource-validator";
import { ParamField } from "./param-field";

interface TypeFieldsProps {
  // definitions of the selected department; does not run before one is selected
  query: UseQueryResult<DepartmentDefinitions>
  type?: ResourceType
  typeName: string | null
  onTypeChange: (name: string | null) => void
  // what is wrong with a parameter
  errorOf: (param: string) => MessageDescriptor | undefined
}

// the type and the parameters it requires
export function TypeFields({ query, type, typeName, onTypeChange, errorOf }: TypeFieldsProps) {
  const { data: definitions, isLoading, isLoadingError, error, refetch } = query

  if (isLoading) return <Spinner />
  if (isLoadingError) return <ErrorMessage error={error} onRetry={() => { void refetch() }}><Trans>Could not load the resource types</Trans></ErrorMessage>
  if (!definitions?.types?.length) return <Text><Trans>This department has no resource types</Trans></Text>
  return (
    <>
      <TypeSelect types={definitions.types} value={typeName} onChange={onTypeChange} error={errorOf("type")} />
      {type?.required.map((name) => (
        // the key clears the value when the type changes
        <ParamField key={`${type.name}.${name}`} name={name} definition={definitions.parameters[name]} error={errorOf(name)} />
      ))}
    </>
  )
}

interface TypeSelectProps {
  types: ResourceType[]
  value: string | null
  onChange: (name: string | null) => void
  error?: MessageDescriptor
}

function TypeSelect({ types, value, onChange, error }: TypeSelectProps) {
  const { t } = useLingui()
  return (
    <FormSelect
      required
      name="params.type"
      label={<Trans>Type</Trans>}
      error={error}
      placeholder={t`Select a type`}
      options={types.map(({ name, description }) => ({ value: name, label: description ?? name }))}
      value={value}
      onChange={onChange}
    />
  )
}
