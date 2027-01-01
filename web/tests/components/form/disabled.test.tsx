import { act, createRef } from 'react'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormArray, FormArrayActions, FormCheckbox, FormGroup, FormNumber, FormSelect, FormTags, FormText } from 'app-components/form'
import { change, input, send, setupForm, WRONG } from './render-form'

const OPTIONS = [{ value: 1, label: 'one' }, { value: 2, label: 'two' }]

describe('disabled inputs', () => {
  it('can not be changed, but are in the values', () => {
    const { onSubmit } = setupForm(
      <>
        <FormText disabled name="text" label="Text" defaultValue="a" transform={(text) => text.toUpperCase()} />
        <FormNumber disabled name="number" label="Number" defaultValue={5} />
        <FormSelect disabled name="select" label="Select" options={OPTIONS} defaultValue={2} />
        <FormCheckbox disabled name="checkbox" label="Checkbox" defaultValue />
        <FormTags disabled name="tags" label="Tags" defaultValue={['x']} />
      </>
    )
    for (const name of ['text', 'number', 'select', 'checkbox', 'tags']) expect(input(name)).toBeDisabled()
    expect(screen.getByLabelText('Tags')).toBeDisabled()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ text: 'A', number: 5, select: 2, checkbox: true, tags: ['x'] })
  })

  it.each([
    ['required text', <FormText disabled required name="a" label="A" />, 'This value is required'],
    ['required number', <FormNumber disabled required name="a" label="A" />, 'This value is required'],
    ['required select', <FormSelect disabled required name="a" label="A" placeholder="none" options={OPTIONS} />, 'This value is required'],
    ['required checkbox', <FormCheckbox disabled required name="a" label="A" />, 'This value is required'],
    ['required tags', <FormTags disabled required name="a" label="A" />, 'This value is required'],
    ['min', <FormNumber disabled name="a" label="A" min={3} defaultValue={2} />, 'The lowest allowed value is 3'],
    ['max', <FormNumber disabled name="a" label="A" max={1} defaultValue={2} />, 'The highest allowed value is 1'],
    ['step', <FormNumber disabled name="a" label="A" min={1} defaultValue={1.5} />, 'This value is not correct'],
    ['validate', <FormText disabled name="a" label="A" validate={() => WRONG} />, 'Wrong value'],
  ])('are checked as always: %s', (_rule, field, text) => {
    const { onSubmit } = setupForm(field)
    expect(screen.queryByText(text)).toBeNull()
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(text)).toBeVisible()
  })

  it('are checked also in a disabled group, before the group', () => {
    const validate = vi.fn()
    const { onSubmit } = setupForm(<FormGroup disabled name="g" validate={validate}><FormText required name="a" label="A" /></FormGroup>)
    send()
    expect(screen.getByText('This value is required')).toBeVisible()
    expect(validate).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('lose the error when the page corrects the value, or what is required', () => {
    const field = (value: string, required = true) => <FormText disabled required={required} name="a" label="A" value={value} />
    const { onSubmit, rerender } = setupForm(field(''))
    send()
    rerender(field('x'))
    expect(screen.queryByText('This value is required')).toBeNull()
    rerender(field(''))
    send()
    expect(screen.getByText('This value is required')).toBeVisible()
    rerender(field('', false))
    expect(screen.queryByText('This value is required')).toBeNull()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ a: '' })
  })

  it('are checked with the option chosen before', () => {
    const field = (disabled: boolean) => <FormSelect required disabled={disabled} name="a" label="A" placeholder="none" options={OPTIONS} />
    const { onSubmit, rerender } = setupForm(field(false))
    change('a', input('a').querySelectorAll('option')[2].value)
    rerender(field(true))
    send()
    expect(onSubmit).toHaveBeenCalledWith({ a: 2 })
  })
})

describe('an error from validate of a disabled group', () => {
  const validate = vi.fn(({ a }: { a: string }) => ({ a: a.length > 2 ? WRONG : undefined }))
  const group = (value: string) => <FormGroup disabled name="g" validate={validate}><FormText required name="a" label="A" value={value} /></FormGroup>

  it('goes away when the page corrects the value', () => {
    const { rerender } = setupForm(group('long'))
    send()
    rerender(group('wrong'))
    expect(screen.getByText('Wrong value')).toBeVisible()
    rerender(group('ok'))
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('is not checked again while an input inside is wrong', () => {
    const { rerender } = setupForm(group('long'))
    send()
    validate.mockClear()
    rerender(group(''))
    expect(validate).not.toHaveBeenCalled()
    expect(screen.getByText('Wrong value')).toBeVisible()
  })
})

it('gives all rows to onChange when they are changed from outside of a disabled array', () => {
  const ref = createRef<FormArrayActions<string>>()
  const onChange = vi.fn()
  setupForm(
    <FormArray disabled ref={ref} name="items" defaultValue={['a']} onChange={onChange}>
      {({ rows }) => rows.map(({ key, name }) => <FormText key={key} name={name} label="Item" />)}
    </FormArray>
  )
  act(() => ref.current.add('b'))
  expect(onChange).toHaveBeenCalledWith(['a', 'b'])
})

it('leaves out plain inputs of a plain disabled fieldset, but not of a disabled group', () => {
  const { onSubmit } = setupForm(
    <>
      <fieldset disabled><input name="plain" defaultValue="1" /><FormText name="own" label="Own" defaultValue="2" /></fieldset>
      <FormGroup disabled name="group"><input name="group.plain" defaultValue="3" /></FormGroup>
    </>
  )
  send()
  expect(onSubmit).toHaveBeenCalledWith({ own: '2', group: { plain: '3' } })
})
