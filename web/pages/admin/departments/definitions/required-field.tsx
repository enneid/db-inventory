import { Box, HStack, IconButton, Text } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { FormArray, FormSelect, SelectOption } from "app-components/form";
import { ArrayRows } from "./array-rows";

interface RequiredFieldProps {
  name: string
  // all parameters of the department, by id
  params: SelectOption<string>[]
}

// Parameters required by a type, in the order of the code of a resource. The value is a list of ids, from the surrounding group.
export function RequiredField({ name, params }: RequiredFieldProps) {
  const { t } = useLingui()
  return (
    <Box data-role="required-params">
      <Text textStyle="sm" fontWeight="medium"><Trans>Required parameters</Trans></Text>
      <Text color="fg.muted" textStyle="xs" mb="2"><Trans>In the order of the code of a resource</Trans></Text>
      <FormArray<string> name={name}>
        {(content) => (
          <ArrayRows content={content} newItem={() => ""} addLabel={<Trans>Add parameter</Trans>} empty={<Trans>No parameters</Trans>}>
            {(row, index, { move, remove }) => {
              const position = index + 1
              return (
                <HStack align="start" gap="1" maxW="30rem">
                  <FormSelect
                    required
                    compact
                    name={row.name}
                    label={t`Parameter ${position}`}
                    placeholder={t`Select a parameter`}
                    options={params}
                    // an empty text for the validator, like a removed parameter
                    transform={(id) => id ?? ""}
                  />
                  <IconButton size="xs" variant="ghost" aria-label={t`Move parameter ${position} up`} onClick={() => move(-1)}>↑</IconButton>
                  <IconButton size="xs" variant="ghost" aria-label={t`Move parameter ${position} down`} onClick={() => move(1)}>↓</IconButton>
                  <IconButton size="xs" variant="ghost" aria-label={t`Remove parameter ${position}`} onClick={remove}>✕</IconButton>
                </HStack>
              )
            }}
          </ArrayRows>
        )}
      </FormArray>
    </Box>
  )
}
