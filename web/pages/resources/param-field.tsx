import { MessageDescriptor } from "@lingui/core";
import { useLingui } from "@lingui/react/macro";
import { FormField, FormSelect, FormText } from "app-components/form";
import { ResourceParam } from "app-services/resource-validator";
import { RULE_TEXTS } from "./rule-texts";

interface ParamFieldProps {
  name: string
  // missing when the department requires a parameter it does not define
  definition?: ResourceParam
  error?: MessageDescriptor
}

export function ParamField({ name, definition, error }: ParamFieldProps) {
  if (!definition) return <FormField required label={name} error={RULE_TEXTS.undefinedParam} />
  if (definition.strict) return <ParamSelect name={name} definition={definition} error={error} />
  return <ParamText name={name} definition={definition} error={error} />
}

const enabledValues = ({ values, disabledvalues }: ResourceParam) => values.filter((value) => !disabledvalues.includes(value))

function ParamSelect({ name, definition, error }: ParamFieldProps) {
  const { t } = useLingui()
  return (
    <FormSelect
      required
      name={`params.${name}`}
      label={name}
      help={definition.description}
      error={error}
      placeholder={t`Select a value`}
      options={enabledValues(definition).map((value) => ({ value, label: value }))}
    />
  )
}

// any value; the known ones are only suggested
function ParamText({ name, definition, error }: ParamFieldProps) {
  return (
    <FormText
      required
      name={`params.${name}`}
      label={name}
      help={definition.description}
      error={error}
      suggestions={enabledValues(definition)}
      maxLength={definition.maxvaluelength ?? undefined}
      autoComplete="off"
    />
  )
}
