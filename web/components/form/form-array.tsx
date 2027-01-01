import { CSSProperties, ReactNode, Ref, useEffect, useImperativeHandle, useReducer, useState } from "react";
import { MessageDescriptor } from "@lingui/core";
import { isEqual } from "lodash";
import { FormContext, FormContextValue, PageUpdate } from "./_form-context";
import { FormGroupOptions, useFormGroup } from "./_use-form-group";
import { useFormReset } from "./_use-form-reset";

interface FormArrayRow<I> {
  // key of the element in React: it stays when the row moves, and with it what the user typed
  key: number
  // name of the input or the group in this row: "0", "1"...
  name: string
  // what the row started with, for defaultValue; not what the user typed
  item: I
}

// They do not change between renders.
export interface FormArrayActions<I> {
  // at the end
  add: (item: I) => void
  remove: (index: number) => void
  // does nothing when there is no such place, so the first row can be moved up
  move: (from: number, to: number) => void
}

export interface FormArrayContent<I> extends FormArrayActions<I> {
  rows: FormArrayRow<I>[]
  // Of the whole array. Show it: such an error stops the form from being sent.
  error?: MessageDescriptor
}

// I: initial value of a row, T: what the inputs of a row give, V: value of the array
interface FormArrayProps<I, T, V> extends Pick<FormGroupOptions<V, T[]>, "name" | "error" | "transform" | "changeOn" | "onlyValid"> {
  // for a component around the array; only the actions, because it does not render again when the rows change
  ref?: Ref<FormArrayActions<I>>
  // V when there is parse, or else the rows. Without it the value comes from the surrounding group or form.
  // Read only when the array appears, and by form.reset().
  defaultValue?: I[] | NoInfer<V>
  // In place of defaultValue, like in FormGroup. The rows get the new items by their places. When the user changed the rows and
  // the page does not know it yet (changeOn, onlyValid), all rows are made again from the items of the page.
  value?: I[] | NoInfer<V>
  // the opposite of transform: makes the rows of the value; an input or a group of a row starts with its item
  parse?: (value: NoInfer<V>) => I[]
  // only the user can not change it: the array is read and checked as always
  disabled?: boolean
  // like in FormGroup, with names such as "1.code"; "" is the array itself
  validate?: FormGroupOptions<NoInfer<V>, T[]>["validate"]
  // also after add, remove and move
  onChange?: FormGroupOptions<NoInfer<V>, T[]>["onChange"]
  children: (content: FormArrayContent<I>) => ReactNode
}

interface RowsState<I> {
  // the items that the rows were made of
  items: I[]
  // the rows of these items, for form.reset()
  initial: Omit<FormArrayRow<I>, "name">[]
  rows: Omit<FormArrayRow<I>, "name">[]
  nextKey: number
  // keys of the rows, in order, when the page and the array agreed the last time
  agreed: number[]
  // the last change of the items by the page
  update?: PageUpdate
  // how many times the user changed the rows
  changes: number
}

type StateChange<I> = (state: RowsState<I>) => RowsState<I>

const applyChange = <I,>(state: RowsState<I>, change: StateChange<I>) => change(state)

function createActions<I>(setState: (change: StateChange<I>) => void): FormArrayActions<I> {
  return {
    add: (item) => setState((state) => ({
      ...state, rows: [...state.rows, { key: state.nextKey, item }], nextKey: state.nextKey + 1, changes: state.changes + 1,
    })),
    remove: (index) => setState((state) => {
      if (!(index in state.rows)) return state
      return { ...state, rows: state.rows.toSpliced(index, 1), changes: state.changes + 1 }
    }),
    move: (from, to) => setState((state) => {
      if (from === to || !(from in state.rows) || !(to in state.rows)) return state
      return { ...state, rows: state.rows.toSpliced(from, 1).toSpliced(to, 0, state.rows[from]), changes: state.changes + 1 }
    }),
  }
}

// The first rows of keep stay, with what is typed in them, and only get new items.
function withItems<I>(state: RowsState<I>, items: I[], keep: RowsState<I>["rows"]): RowsState<I> {
  const rows = items.map((item, index) => ({ key: keep[index]?.key ?? state.nextKey + index, item }))
  return { ...state, items, initial: rows, rows, nextKey: state.nextKey + items.length }
}

const keysOf = (rows: RowsState<unknown>["rows"]) => rows.map(({ key }) => key)

// the same, and the page knows these rows
function withAgreedItems<I>(state: RowsState<I>, items: I[], keep: RowsState<I>["rows"]): RowsState<I> {
  const next = withItems(state, items, keep)
  return { ...next, agreed: keysOf(next.rows) }
}

const EMPTY = { items: [], initial: [], rows: [], nextKey: 0, agreed: [], changes: 0 }

// Without value of the array or around it, items do not change and there is no update.
function useRows<I>(items: I[], { update, agreements }: Pick<FormContextValue, "update" | "agreements">) {
  // Not useState: it counts the next state before the render, and when an action changes nothing (the last row moved down),
  // React can put that old state in place of the one set below, during the render.
  const [state, setState] = useReducer(applyChange<I>, null, (): RowsState<I> => ({ ...withAgreedItems(EMPTY, items, []), update }))
  const [lastUpdate, setLastUpdate] = useState(update)
  const { rows, changes } = state
  const previous = (update?.previous ?? NO_ITEMS) as I[]
  // Otherwise the last change of the rows still waits, and an item given by its place would get to another row.
  const isAgreed = isEqual(keysOf(rows), state.agreed)
  if (update !== lastUpdate) setLastUpdate(update)
  // the number is different also when transform leaves out some rows
  if (update !== lastUpdate && !isEqual(previous, items)) {
    setState(() => ({ ...withAgreedItems(state, items, isAgreed && rows.length === previous.length ? rows : []), update }))
  } else if (items !== state.items) {
    // the user changed the rows, and the page agreed
    if (rows.length === items.length) setState(() => withItems(state, items, rows))
    else setState(() => ({ ...state, items, initial: withItems(state, items, []).rows, nextKey: state.nextKey + items.length }))
  }

  // The rows from this render, as they are in the value. Before the effect that reports their change.
  useEffect(() => {
    const agreed = keysOf(rows)
    const agree = () => setState((state) => ({ ...state, agreed }))
    agreements?.add(agree)
    return () => { agreements?.delete(agree) }
  })

  const [actions] = useState(() => createActions(setState))
  const reset = () => setState((state) => ({ ...state, rows: state.initial, agreed: keysOf(state.initial) }))
  return { rows: rows.map((row, index) => ({ ...row, name: String(index) })), changes, update: state.update, actions, reset }
}

function useFormArray<I, T, V>({ ref: actionsRef, value, defaultValue, parse, transform, ...options }: Omit<FormArrayProps<I, T, V>, "children" | "disabled">) {
  // the names 0, 1... give an object, with the keys in order
  const toArray = (values: Record<string, T>) => {
    const items = Object.values(values)
    return (transform ? transform(items) : items) as V
  }
  const { ref, fullName, context: group, handlers, giveHeld, error } = useFormGroup<V, Record<string, T>>("FormArray", {
    ...options,
    value: value as V,
    defaultValue: defaultValue as V,
    parse: parse as (value: V) => any,
    transform: toArray,
  })
  const { rows, changes, update, actions, reset } = useRows((group.defaults ?? NO_ITEMS) as I[], group)
  useImperativeHandle(actionsRef, () => actions, [actions])
  // by the present place of a row, so that a new or a moved one does not get the item of another.
  // And only an update of the items: the places in another one can be different than the ones of the rows.
  const context = { ...group, defaults: rows.map(({ item }) => item), update }

  // Adding, removing and moving have no DOM event. After the render, when the inputs have their new names.
  useEffect(() => { if (changes) context.changed(ref.current) }, [changes])
  useEffect(giveHeld)

  // like in the inputs, form.reset() does not call onChange
  useFormReset(ref, reset)

  return { ref, fullName, context, handlers, content: { rows, ...actions, error } }
}

// An array from repeated inputs or groups. It has no look of its own: children draw the rows and the buttons.
export function FormArray<I, T = I, V = T[]>({ disabled, children, ...props }: FormArrayProps<I, T, V>) {
  const { ref, fullName, context, handlers, content } = useFormArray(props)
  return (
    <fieldset ref={ref} name={fullName} disabled={disabled} {...handlers} style={NO_BOX}>
      <FormContext value={context}>{children(content)}</FormContext>
    </fieldset>
  )
}

// the same array in each render
const NO_ITEMS: never[] = []

// Form needs the element, but the layout belongs to what is around it.
const NO_BOX: CSSProperties = { display: "contents" }
