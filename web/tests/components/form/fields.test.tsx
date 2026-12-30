import { useState } from 'react'
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormCheckbox, FormNumber, FormSelect, FormText } from 'app-components/form'
import { change, input, OTHER, send, setup, setupForm, toggle, WRONG } from './render-form'

const NUMBERS = [{ value: 0, label: 'zero' }, { value: 2, label: 'two' }]

describe('value given to onChange', () => {
  it('is a string in FormText', () => {
    const onChange = vi.fn()
    setup(<FormText name="field" label="Field" onChange={onChange} />)
    change('field', '12')
    change('field', '')
    expect(onChange.mock.calls).toEqual([['12'], ['']])
  })

  it('is a number, or null when empty, in FormNumber', () => {
    const onChange = vi.fn()
    setup(<FormNumber name="field" label="Field" onChange={onChange} />)
    change('field', '1.5')
    change('field', '0')
    change('field', '')
    expect(onChange.mock.calls).toEqual([[1.5], [0], [null]])
  })

  it('has the type of the options, or is null when empty, in FormSelect', () => {
    const onChange = vi.fn()
    setup(<FormSelect name="field" label="Field" placeholder="Select" options={NUMBERS} onChange={onChange} />)
    change('field', '2')
    change('field', '0')
    change('field', '')
    expect(onChange.mock.calls).toEqual([[2], [0], [null]])
  })

  it('is a boolean in FormCheckbox', async () => {
    const onChange = vi.fn()
    setup(<FormCheckbox name="field" label="Field" onChange={onChange} />)
    await toggle('field')
    await toggle('field')
    expect(onChange.mock.calls).toEqual([[true], [false]])
  })

  it('is changed by transform', () => {
    const onChange = vi.fn()
    setup(<FormNumber name="field" label="Field" transform={(value) => `${value} cm`} onChange={onChange} />)
    change('field', '3')
    expect(onChange).toHaveBeenCalledWith('3 cm')
  })
})

it('shows the value of the parent when controlled', async () => {
  function Controlled() {
    const [amount, setAmount] = useState<number | null>(null)
    const [active, setActive] = useState(false)
    return (
      <>
        <FormNumber name="amount" label="Amount" value={amount} onChange={setAmount} />
        <FormCheckbox name="active" label="Active" value={active} onChange={setActive} />
        <button onClick={() => { setAmount(7); setActive(true) }}>Fill</button>
        <button onClick={() => setAmount(null)}>Clear</button>
      </>
    )
  }
  setup(<Controlled />)
  expect(input('amount').value).toBe('')

  fireEvent.click(screen.getByText('Fill'))
  await vi.waitFor(() => expect(input('active').checked).toBe(true))
  expect(input('amount').value).toBe('7')

  fireEvent.click(screen.getByText('Clear'))
  expect(input('amount').value).toBe('')
})

it('suggests texts in FormText', () => {
  setup(<FormText name="field" label="Field" suggestions={['CEDAR', 'BEECH']} />)
  expect(Array.from(input('field').list.options, (option) => option.value)).toEqual(['CEDAR', 'BEECH'])
})

it('connects the label and shows the help', () => {
  setup(<FormText name="field" label="Field" help="Some help" />)
  expect(screen.getByLabelText('Field')).toBe(input('field'))
  expect(screen.getByText('Some help')).toBeInTheDocument()
})

describe('error of the page', () => {
  it('is translated and follows the language', () => {
    const { i18n } = setup(<FormText name="field" label="Field" error={WRONG} />)
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    act(() => i18n.activate('pl'))
    expect(screen.getByText('Zła wartość')).toBeInTheDocument()
  })

  it('gives way to the error of validate', () => {
    setup(<FormText name="field" label="Field" error={OTHER} validate={(value) => value ? null : WRONG} />)
    expect(screen.getByText('Other error')).toBeInTheDocument()

    fireEvent.blur(input('field'))
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
    expect(screen.queryByText('Other error')).toBeNull()
  })
})

describe('validate', () => {
  const max5 = (value: number | null) => value > 5 ? WRONG : null

  it('shows the error after the input is left and hides it when the value is corrected', () => {
    setup(<FormNumber name="field" label="Field" validate={max5} />)
    change('field', '6')
    expect(screen.queryByText('Wrong value')).toBeNull()

    fireEvent.blur(input('field'))
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    change('field', '5')
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('gets the value after transform', () => {
    setup(<FormNumber name="field" label="Field" defaultValue={1} transform={(value) => value * 10} validate={max5} />)
    fireEvent.blur(input('field'))
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
  })

  it.each([
    ['FormText', <FormText name="field" label="Field" validate={() => WRONG} />],
    ['FormNumber', <FormNumber name="field" label="Field" validate={() => WRONG} />],
    ['FormSelect', <FormSelect name="field" label="Field" options={NUMBERS} validate={() => WRONG} />],
    ['FormCheckbox', <FormCheckbox name="field" label="Field" validate={() => WRONG} />],
  ])('stops the form and shows the error in %s', (_, field) => {
    const { onSubmit } = setupForm(field)
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
  })

  it('hides the error after form.reset(), also when the initial value is wrong', () => {
    setupForm(<FormNumber name="field" label="Field" defaultValue={6} validate={max5} />)
    send()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    act(() => input('field').form.reset())
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('starts again after form.reset()', () => {
    const { onSubmit } = setupForm(<FormNumber name="field" label="Field" defaultValue={1} validate={max5} />)
    change('field', '6')
    send()
    act(() => input('field').form.reset())
    expect(screen.queryByText('Wrong value')).toBeNull()

    send()
    expect(onSubmit).toHaveBeenCalledWith({ field: 1 })
  })
})

// checked by tsc, not by vitest
it('has typed values', () => {
  const fields = [
    // @ts-expect-error a number, not a string
    <FormNumber name="field" label="Field" onChange={(value: string) => value} />,
    // @ts-expect-error a number like in the options
    <FormSelect name="field" label="Field" options={NUMBERS} onChange={(value: string) => value} />,
    // @ts-expect-error a boolean
    <FormCheckbox name="field" label="Field" onChange={(value: string) => value} />,
    // @ts-expect-error transform gives a string
    <FormNumber name="field" label="Field" transform={String} onChange={(value: number) => value} />,
    // @ts-expect-error validate gets the result of transform too
    <FormNumber name="field" label="Field" transform={String} validate={(value: number) => null} />,
  ]
  expect(fields).toHaveLength(5)
})

describe('compact', () => {
  it('hides the label, but the input still has it', () => {
    setup(<>
      <FormText compact name="text" label="Code" placeholder="Search" />
      <FormSelect compact name="select" label="Department" placeholder="All" options={NUMBERS} />
    </>)
    expect(screen.getByLabelText('Code')).toBe(input('text'))
    expect(screen.getByLabelText('Department')).toBe(input('select'))
    expect(screen.getByText('Code')).toHaveStyle({ position: 'absolute' })
    expect(input('text').placeholder).toBe('Search')
  })
})
