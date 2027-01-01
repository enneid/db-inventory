import { Fragment, ReactNode, useRef } from "react";
import { flushSync } from "react-dom";
import { Button, Stack, Text } from "@chakra-ui/react";
import { useLingui } from "@lingui/react/macro";
import { FormArrayContent } from "app-components/form";

type Row<I> = FormArrayContent<I>["rows"][number]

interface RowActions {
  remove: () => void
  // -1: up, 1: down
  move: (offset: number) => void
}

interface ArrayRowsProps<I> {
  // from FormArray
  content: FormArrayContent<I>
  newItem: () => I
  addLabel: ReactNode
  // shown when there are no rows
  empty: ReactNode
  children: (row: Row<I>, index: number, actions: RowActions) => ReactNode
}

// The changes are rendered at once, so that the focus can move to a new element.
function useArrayRows<I>({ content: { add, remove, move }, newItem }: Pick<ArrayRowsProps<I>, "content" | "newItem">) {
  const rowsRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)

  const addRow = () => {
    flushSync(() => add(newItem()))
    rowsRef.current.lastElementChild.querySelector<HTMLElement>("input, select").focus()
  }
  const actionsOf = (index: number): RowActions => ({
    remove: () => {
      flushSync(() => remove(index))
      addRef.current.focus()
    },
    // React itself gives the focus back to the button of a moved row
    move: (offset) => move(index, index + offset),
  })
  return { rowsRef, addRef, addRow, actionsOf }
}

// Common view of the arrays: the rows, a button that adds one and the error of the whole array.
export function ArrayRows<I>({ content, newItem, addLabel, empty, children }: ArrayRowsProps<I>) {
  const { rowsRef, addRef, addRow, actionsOf } = useArrayRows({ content, newItem })
  const { rows, error } = content
  const { t } = useLingui()
  return (
    <Stack gap="3" align="start">
      {rows.length === 0 && <Text color="fg.muted" textStyle="sm">{empty}</Text>}
      <Stack ref={rowsRef} gap="3" width="full" hidden={rows.length === 0}>
        {rows.map((row, index) => <Fragment key={row.key}>{children(row, index, actionsOf(index))}</Fragment>)}
      </Stack>
      {error && <Text color="fg.error" textStyle="xs">{t(error)}</Text>}
      <Button ref={addRef} size="xs" variant="outline" onClick={addRow}>{addLabel}</Button>
    </Stack>
  )
}
