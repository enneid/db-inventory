import { createRef, Ref, StrictMode } from 'react'
import { useLingui } from '@lingui/react'
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormArray, FormArrayActions, FormCheckbox, FormErrors, FormGroup, FormNumber, FormText } from 'app-components/form'
import { change, input, OTHER, send, setup, setupForm, WRONG } from './render-form'

interface Item { code: string, amount?: number }

interface ItemsProps {
  ref?: Ref<FormArrayActions<Item>>
  items?: Item[]
  disabled?: boolean
  validate?: (items: Item[]) => FormErrors
  onChange?: (items: Item[]) => void
}

// groups in rows
function Items({ items, ...props }: ItemsProps) {
  const { _ } = useLingui()
  return (
    <FormArray name="items" defaultValue={items} {...props}>
      {({ rows, add, remove, move, error }) => (
        <>
          {rows.map(({ key, name, item }, index) => (
            <FormGroup key={key} name={name}>
              <FormText required name="code" label="Code" defaultValue={item.code} />
              <FormNumber name="amount" label="Amount" defaultValue={item.amount} />
              <button type="button" onClick={() => remove(index)}>{`remove ${index}`}</button>
              <button type="button" onClick={() => move(index, index - 1)}>{`up ${index}`}</button>
              <button type="button" onClick={() => move(index, index + 1)}>{`down ${index}`}</button>
            </FormGroup>
          ))}
          {error && <p>{_(error)}</p>}
          <button type="button" onClick={() => add({ code: 'new' })}>add</button>
        </>
      )}
    </FormArray>
  )
}

const press = (text: string) => fireEvent.click(screen.getByText(text))
const codes = () => Array.from(document.querySelectorAll<HTMLInputElement>('[name$=".code"]'), ({ name, value }) => [name, value])
const ABC: Item[] = [{ code: 'a', amount: 1 }, { code: 'b', amount: 2 }, { code: 'c', amount: 3 }]

describe('value', () => {
  it('is an array of objects from groups', () => {
    const { onSubmit } = setupForm(<Items items={ABC} />)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: ABC })
  })

  it('is an array of simple values from inputs, in the order of the rows, also above ten', () => {
    const names = Array.from({ length: 12 }, (_, index) => `n${index}`)
    const { onSubmit } = setupForm(
      <FormArray name="names" defaultValue={names}>
        {({ rows }) => rows.map(({ key, name, item }) => <FormText key={key} name={name} label="Name" defaultValue={item} />)}
      </FormArray>
    )
    send()
    expect(onSubmit).toHaveBeenCalledWith({ names })
  })

  it('is empty without rows, also after removing the last one', () => {
    const { onSubmit } = setupForm(<Items />)
    send()
    press('add')
    press('remove 0')
    send()
    expect(onSubmit.mock.calls).toEqual([[{ items: [] }], [{ items: [] }]])
  })

  it('can have other arrays inside', () => {
    const { onSubmit } = setupForm(
      <FormArray name="types" defaultValue={[{ required: ['x', 'y'] }, { required: [] }]}>
        {({ rows }) => rows.map(({ key, name, item }) => (
          <FormGroup key={key} name={name}>
            <FormArray name="required" defaultValue={item.required}>
              {({ rows, remove }) => rows.map(({ key, name, item }, index) => (
                <div key={key}>
                  <FormText name={name} label="Name" defaultValue={item} />
                  <button type="button" onClick={() => remove(index)}>{`remove ${item}`}</button>
                </div>
              ))}
            </FormArray>
          </FormGroup>
        ))}
      </FormArray>
    )
    expect(input('types.0.required.1').value).toBe('y')
    press('remove x')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ types: [{ required: ['y'] }, { required: [] }] })
  })

  it('is the result of transform', () => {
    const { onSubmit } = setupForm(
      <FormArray name="values" defaultValue={['A', 'B']} transform={(rows: { value: string, on: boolean }[]) => rows.filter(({ on }) => on).map(({ value }) => value)}>
        {({ rows }) => rows.map(({ key, name, item }) => (
          <FormGroup key={key} name={name}>
            <FormText name="value" label="Value" defaultValue={item} />
            <FormCheckbox name="on" label="On" defaultValue={item === 'B'} />
          </FormGroup>
        ))}
      </FormArray>
    )
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['B'] })
  })

  it('is the same when the array is disabled', () => {
    const { onSubmit } = setupForm(<><Items items={ABC} disabled /></>)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: ABC })
  })
})

describe('rows', () => {
  it('keep what was typed when another one is removed', () => {
    const { onSubmit } = setupForm(<Items items={ABC} />)
    change('items.2.code', 'typed')
    press('remove 1')
    expect(codes()).toEqual([['items.0.code', 'a'], ['items.1.code', 'typed']])
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: [ABC[0], { code: 'typed', amount: 3 }] })
  })

  it('keep what was typed when they move', () => {
    setupForm(<Items items={ABC} />)
    change('items.0.code', 'typed')
    press('down 0')
    press('up 2')
    expect(codes()).toEqual([['items.0.code', 'b'], ['items.1.code', 'c'], ['items.2.code', 'typed']])
  })

  it('stay when there is no place to move', () => {
    const onChange = vi.fn()
    setupForm(<Items items={ABC} onChange={onChange} />)
    press('up 0')
    press('down 2')
    expect(codes().map(([, code]) => code)).toEqual(['a', 'b', 'c'])
    expect(onChange).not.toHaveBeenCalled()
  })

  it('are added at the end with new inputs, not the ones of a removed row', () => {
    setupForm(<Items items={ABC} />)
    change('items.2.code', 'typed')
    press('remove 2')
    press('add')
    expect(codes().map(([, code]) => code)).toEqual(['a', 'b', 'new'])
  })

  it('are separate when a few are added', () => {
    const { onSubmit } = setupForm(<Items />)
    press('add')
    press('add')
    press('add')
    change('items.0.code', 'first')
    change('items.2.code', 'last')
    press('remove 1')
    press('down 0')
    expect(codes()).toEqual([['items.0.code', 'last'], ['items.1.code', 'first']])
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: [{ code: 'last', amount: null }, { code: 'first', amount: null }] })
  })

  it('come back after form.reset(), without onChange', () => {
    const onChange = vi.fn()
    const { onSubmit } = setupForm(<Items items={ABC} onChange={onChange} />)
    change('items.0.code', 'typed')
    press('down 0')
    press('remove 0')
    press('add')
    onChange.mockClear()
    act(() => input('items.0.code').form.reset())
    expect(codes().map(([, code]) => code)).toEqual(['a', 'b', 'c'])
    expect(onChange).not.toHaveBeenCalled()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: ABC })
  })
})

describe('onChange', () => {
  it('gets the new value after typing, adding, moving and removing, and then the group around', () => {
    const calls: unknown[] = []
    setupForm(
      <StrictMode>
        <FormGroup name="outer" onChange={({ items }: { items: Item[] }) => calls.push(`outer ${items.map(({ code }) => code)}`)}>
          <Items items={[{ code: 'a' }]} onChange={(items) => calls.push(items.map(({ code }) => code).join())} />
        </FormGroup>
      </StrictMode>
    )
    expect(calls).toEqual([])
    change('outer.items.0.code', 'b')
    press('add')
    press('down 0')
    press('remove 0')
    expect(calls).toEqual(['b', 'outer b', 'b,new', 'outer b,new', 'new,b', 'outer new,b', 'b', 'outer b'])
  })
})

describe('ref', () => {
  it('gives the actions to a component around the array', () => {
    const ref = createRef<FormArrayActions<Item>>()
    const onChange = vi.fn()
    const { onSubmit } = setupForm(<Items ref={ref} items={ABC} onChange={onChange} />)
    const actions = ref.current
    // a few at once, each works on the result of the previous one
    act(() => {
      actions.add({ code: 'd', amount: 4 })
      actions.remove(0)
      actions.move(2, 0)
    })
    expect(codes()).toEqual([['items.0.code', 'd'], ['items.1.code', 'b'], ['items.2.code', 'c']])
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(ref.current).toBe(actions)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ items: [{ code: 'd', amount: 4 }, ABC[1], ABC[2]] })
  })

  it('is empty after the array disappears', () => {
    const ref = createRef<FormArrayActions<Item>>()
    const { rerender } = setupForm(<Items ref={ref} />)
    rerender(null)
    expect(ref.current).toBeNull()
  })
})

describe('validate', () => {
  it('shows an error in its row; the row loses it after getting another number', () => {
    const { onSubmit } = setupForm(<Items items={ABC} validate={(items) => Object.fromEntries(items.map(({ code }, index) => [`${index}.code`, code === 'c' ? WRONG : undefined]))} />)
    const wrong = () => codes().filter(([name]) => input(name).getAttribute('aria-invalid') === 'true').map(([, code]) => code)
    send()
    expect(wrong()).toEqual(['c'])
    press('remove 0')
    expect(wrong()).toEqual([])
    send()
    expect(wrong()).toEqual(['c'])
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('gives the error of the whole array to the content until the rows change', () => {
    const { onSubmit } = setupForm(<Items validate={(items) => ({ '': items.length ? undefined : OTHER })} />)
    send()
    expect(screen.getByText('Other error')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    press('add')
    expect(screen.queryByText('Other error')).toBeNull()
    send()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('does not run when an input in a row is wrong', () => {
    const validate = vi.fn()
    const { onSubmit } = setupForm(<Items items={[{ code: '' }]} validate={validate} />)
    send()
    expect(validate).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

it('works only inside Form', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => setup(<FormArray name="array">{() => null}</FormArray>)).toThrow('FormArray "array" has to be inside Form')
  log.mockRestore()
})

// checked by tsc, not by vitest
it('has typed values', () => {
  const content = () => null as null
  const forms = [
    <FormArray name="a" defaultValue={['x']} onChange={(texts) => texts[0].trim()}>{content}</FormArray>,
    // @ts-expect-error an array of texts, like defaultValue
    <FormArray name="a" defaultValue={['x']} onChange={(texts: number[]) => texts}>{content}</FormArray>,
    // @ts-expect-error transform gives a number
    <FormArray name="a" defaultValue={['x']} transform={(texts) => texts.length} validate={(count: string) => null}>{content}</FormArray>,
    // @ts-expect-error a new row has the same type
    <FormArray name="a" defaultValue={['x']}>{({ add }) => <button onClick={() => add(5)} />}</FormArray>,
    // @ts-expect-error the ref too
    <FormArray name="a" defaultValue={['x']} ref={createRef<FormArrayActions<number>>()}>{content}</FormArray>,
  ]
  expect(forms).toHaveLength(5)
})
