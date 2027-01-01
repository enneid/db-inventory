import { RefObject, useRef } from "react";
import { TagsInput, useFieldContext } from "@chakra-ui/react";
import { useLingui } from "@lingui/react/macro";
import { isEqual, uniq } from "lodash";
import { FieldAnchor } from "./field-anchor";
import { FormField, InputFieldProps } from "./form-field";
import { ValueProps } from "./_field-value";
import { useCustomValue } from "./use-custom-value";

// not a comma, which can be a part of a value: "2,5"
const DELIMITER = ";"
const NONE: string[] = []
const trim = (text: string) => text.trim()

interface FormTagsProps<V> extends InputFieldProps, ValueProps<string[], V> {
  // value with onChange, or only defaultValue
  value?: string[]
  // Changes each new tag; trim without it. Empty and repeated ones are left out after that.
  sanitize?: (text: string) => string
  // visible when there are no tags
  placeholder?: string
}

function useFormTags<V>({ name, required, disabled, error, value, defaultValue, parse, sanitize = trim, transform, validate, onChange, changeOn }: Omit<FormTagsProps<V>, "label" | "help" | "placeholder">) {
  const inputRef = useRef<HTMLInputElement>(null)
  const tags = useCustomValue({ name, required, disabled, error, value, initial: NONE, defaultValue, parse, transform, validate, onChange, changeOn })
  const change = (texts: string[]) => {
    // a pasted list can have empty parts
    const next = uniq(texts.map(sanitize)).filter((text) => text !== "")
    if (!isEqual(next, tags.value)) tags.change(next)
  }
  // the browser focuses the anchor when the value is wrong
  const focus = () => inputRef.current.focus()
  return { inputRef, tags, sanitize, change, focus }
}

// A list of texts: Enter, ";" or leaving the input adds a tag. A tag can not be edited: Chakra drops an unfinished edit without a word.
export function FormTags<V = string[]>({ label, help, placeholder, ...props }: FormTagsProps<V>) {
  const { inputRef, tags, sanitize, change, focus } = useFormTags(props)
  return (
    <FormField label={label} help={help} required={props.required} disabled={props.disabled} error={tags.error}>
      <Tags inputRef={inputRef} value={tags.value} onChange={change} onBlur={tags.touch} sanitize={sanitize} placeholder={placeholder} />
      <FieldAnchor {...tags.anchorProps} onFocus={focus} />
    </FormField>
  )
}

interface TagsProps {
  inputRef: RefObject<HTMLInputElement>
  value: string[]
  onChange: (value: string[]) => void
  onBlur: () => void
  sanitize: (text: string) => string
  placeholder?: string
}

function useTagTexts() {
  const { t } = useLingui()
  // for screen readers
  return {
    deleteTagTriggerLabel: (tag: string) => t`Remove ${tag}`,
    tagAdded: (tag: string) => t`Added ${tag}`,
    tagsPasted: (tags: string[]) => {
      const list = tags.join(", ")
      return t`Added ${list}`
    },
    tagDeleted: (tag: string) => t`Removed ${tag}`,
    tagSelected: (tag: string) => t`Selected ${tag}. Press Delete to remove it`,
  }
}

// A long tag breaks into lines. By default its whole width counts for the fieldset around, which makes the page wider than a phone.
const LONG_TAG = {
  "& [data-part=item-preview]": { height: "auto", minHeight: "var(--tags-input-item-height)" },
  "& [data-part=item-text]": { display: "block", overflowWrap: "anywhere" },
}

function Tags({ inputRef, value, onChange, onBlur, sanitize, placeholder }: TagsProps) {
  const { ids } = useFieldContext()
  const translations = useTagTexts()
  return (
    <TagsInput.Root
      // The label belongs to the text input. By default it belongs to a hidden one, which gives one text, so FieldAnchor is used instead.
      ids={{ label: ids.label, input: ids.control }}
      value={value}
      onValueChange={({ value }) => onChange(value)}
      sanitizeValue={sanitize}
      delimiter={DELIMITER}
      addOnPaste
      blurBehavior="add"
      translations={translations}
    >
      <TagsInput.Control bg="white">
        <TagsInput.Items css={LONG_TAG} />
        <TagsInput.Input ref={inputRef} placeholder={placeholder} onBlur={onBlur} />
      </TagsInput.Control>
    </TagsInput.Root>
  )
}
