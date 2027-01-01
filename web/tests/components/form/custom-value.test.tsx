import { useState } from 'react'
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FieldAnchor, Form, FormField, FormGroup, FormText, InputFieldProps, useCustomValue, ValueProps } from 'app-components/form'
import { input, OTHER, send, setup, setupForm, WRONG } from './render-form'

interface FormDaysProps<V> extends InputFieldProps, ValueProps<Date[], V> {
  value?: Date[]
  defaultValue?: Date[]
}

const FIRST = new Date(2026, 0, 1)
const SECOND = new Date(2026, 0, 2)
const NONE: Date[] = []

// an example of an own control: no input, and a value that is not a text
function FormDays<V = Date[]>({ name, label, help, required, error, value, defaultValue, ...props }: FormDaysProps<V>) {
  const days = useCustomValue({ name, required, error, value, initial: defaultValue ?? NONE, ...props })
  return (
    <FormField label={label} help={help} required={required} error={days.error}>
      <div onBlur={days.touch}>
        <button type="button" onClick={() => days.change([...days.value, days.value.length ? SECOND : FIRST])}>Add day</button>
        <button type="button" onClick={() => days.change([])}>Clear</button>
        <span>{days.value.length} days</span>
      </div>
      <FieldAnchor {...days.anchorProps} />
    </FormField>
  )
}

const add = () => fireEvent.click(screen.getByText('Add day'))
const clear = () => fireEvent.click(screen.getByText('Clear'))

it('gives a value of any type to onChange and to the form', () => {
  const onChange = vi.fn()
  const { onSubmit } = setupForm(<FormDays name="work.days" label="Days" onChange={onChange} />)
  add()
  add()
  expect(onChange.mock.calls).toEqual([[[FIRST]], [[FIRST, SECOND]]])
  send()
  expect(onSubmit).toHaveBeenCalledWith({ work: { days: [FIRST, SECOND] } })
})

it('gives the result of transform', () => {
  const { onSubmit } = setupForm(<FormDays name="days" label="Days" transform={(days) => days.length} />)
  add()
  send()
  expect(onSubmit).toHaveBeenCalledWith({ days: 1 })
})

it('takes the value from the parent when controlled', () => {
  function Controlled() {
    const [days, setDays] = useState([FIRST, SECOND])
    return <FormDays name="days" label="Days" value={days} onChange={setDays} />
  }
  const { onSubmit } = setupForm(<Controlled />)
  expect(screen.getByText('2 days')).toBeInTheDocument()
  clear()
  expect(screen.getByText('0 days')).toBeInTheDocument()
  send()
  expect(onSubmit).toHaveBeenCalledWith({ days: [] })
})

it('works in a group, also in a disabled one', () => {
  const group = (disabled: boolean) => <FormGroup name="work" disabled={disabled}><FormDays name="days" label="Days" defaultValue={[FIRST]} /></FormGroup>
  const { onSubmit, rerender } = setupForm(group(false))
  send()
  expect(onSubmit).toHaveBeenLastCalledWith({ work: { days: [FIRST] } })

  rerender(group(true))
  send()
  expect(onSubmit).toHaveBeenLastCalledWith({ work: { days: [FIRST] } })
})

it('gives its new value to onChange of the groups around it', () => {
  const calls: unknown[] = []
  setupForm(
    <FormGroup name="outer" onChange={(value) => calls.push(value)}>
      <FormGroup name="inner" onChange={(value) => calls.push(value)}><FormDays name="days" label="Days" transform={(days) => days.length} /></FormGroup>
    </FormGroup>
  )
  add()
  clear()
  expect(calls).toEqual([{ days: 1 }, { inner: { days: 1 } }, { days: 0 }, { inner: { days: 0 } }])
})

it('works outside of Form', () => {
  const onChange = vi.fn()
  setup(<FormDays name="days" label="Days" onChange={onChange} />)
  add()
  expect(onChange).toHaveBeenCalledWith([FIRST])
})

describe('wrong value', () => {
  it('stops the form when a required control is empty', () => {
    const { onSubmit } = setupForm(<FormDays required name="days" label="Days" />)
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    add()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ days: [FIRST] })
  })

  it('stops the form when validate finds an error', () => {
    const { onSubmit } = setupForm(<FormDays name="days" label="Days" validate={(days) => days.length < 2 ? WRONG : null} />)
    add()
    expect(screen.queryByText('Wrong value')).toBeNull()
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    add()
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('is shown after the control is left', () => {
    setupForm(<FormDays name="days" label="Days" validate={() => WRONG} />)
    fireEvent.blur(screen.getByText('Add day'))
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
  })

  it('shows errors of the form and its group until the control changes', () => {
    setup(
      <Form validate={() => ({ work: OTHER, 'work.days': WRONG })} onSubmit={() => {}}>
        <FormGroup name="work"><FormDays name="days" label="Days" /></FormGroup>
        <button>Send</button>
      </Form>
    )
    send()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
    expect(screen.getByText('Other error')).toBeInTheDocument()

    add()
    expect(screen.queryByText('Wrong value')).toBeNull()
    expect(screen.queryByText('Other error')).toBeNull()
  })
})

it('returns to the initial value after form.reset()', () => {
  const { onSubmit } = setupForm(<FormDays name="days" label="Days" defaultValue={[FIRST]} />)
  add()
  act(() => input('days').form.reset())
  expect(screen.getByText('1 days')).toBeInTheDocument()
  send()
  expect(onSubmit).toHaveBeenCalledWith({ days: [FIRST] })
})

it('has an anchor that the browser validates, but the user can not see or reach', () => {
  setupForm(<><FormDays name="days" label="Days" /><FormText name="text" label="Text" /></>)
  const anchor = input('days')
  expect(anchor.willValidate).toBe(true)
  expect(anchor.tabIndex).toBe(-1)
  expect(anchor).toHaveStyle({ opacity: '0', position: 'absolute' })
})

// checked by tsc, not by vitest
it('has typed values', () => {
  // @ts-expect-error days, not a string
  const field = <FormDays name="days" label="Days" onChange={(value: string) => value} />
  expect(field).toBeTruthy()
})
