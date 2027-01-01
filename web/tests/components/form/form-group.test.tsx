import { act, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Form, FormCheckbox, FormErrors, FormGroup, FormNumber, FormSelect, FormText } from 'app-components/form'
import { change, input, OTHER, send, setup, setupForm, toggle, WRONG } from './render-form'

class Money {
  constructor(public amount: number, public currency: string) {}
}

interface RawMoney { amount: number, currency: string }

interface FormMoneyProps {
  name: string
  amount?: number
  disabled?: boolean
  validate?: (money: Money) => FormErrors
}

// an example of an own input made of a few others
function FormMoney({ name, amount = 5, disabled, validate }: FormMoneyProps) {
  return (
    <FormGroup name={name} label={name} disabled={disabled} transform={({ amount, currency }: RawMoney) => new Money(amount, currency)} validate={validate}>
      <FormNumber name="amount" label="Amount" defaultValue={amount} />
      <FormSelect name="currency" label="Currency" options={[{ value: 'PLN', label: 'PLN' }, { value: 'EUR', label: 'EUR' }]} />
    </FormGroup>
  )
}

const positive = ({ amount }: Money): FormErrors => ({ amount: amount > 0 ? undefined : WRONG })

describe('value', () => {
  it('is an object from the inputs inside', () => {
    const { onSubmit } = setupForm(
      <>
        <FormGroup name="address">
          <FormText name="city" label="City" defaultValue="Cracow" />
          <FormNumber name="geo.lat" label="Latitude" defaultValue={50} />
          <input name="plain" defaultValue="a" />
        </FormGroup>
        <FormText name="city" label="Other city" defaultValue="Warsaw" />
      </>
    )
    expect(input('address.city').value).toBe('Cracow')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ address: { city: 'Cracow', geo: { lat: 50 }, plain: 'a' }, city: 'Warsaw' })
  })

  it('is the result of transform', () => {
    const { onSubmit } = setupForm(<><FormMoney name="price" /><FormMoney name="cost" amount={7} /></>)
    change('price.currency', 'EUR')
    send()
    const { price, cost } = onSubmit.mock.calls[0][0]
    expect(price).toBeInstanceOf(Money)
    expect(price).toEqual(new Money(5, 'EUR'))
    expect(cost).toEqual(new Money(7, 'PLN'))
  })

  it('can have other groups inside', () => {
    const { onSubmit } = setupForm(
      <FormGroup name="order" transform={(order: { price: Money, count: number }) => ({ total: order.price.amount * order.count })}>
        <FormMoney name="price" />
        <FormNumber name="count" label="Count" defaultValue={3} />
      </FormGroup>
    )
    expect(input('order.price.amount')).toBeInTheDocument()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ order: { total: 15 } })
  })

  it('is read and checked also when the group is disabled', () => {
    const { onSubmit, rerender } = setupForm(<FormMoney name="price" disabled validate={positive} />)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ price: new Money(5, 'PLN') })
    rerender(<FormMoney key="other" name="price" amount={0} disabled validate={positive} />)
    send()
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(screen.getByText('Wrong value')).toBeVisible()
  })
})

describe('validate', () => {
  it('gets the result of transform, stops the form and shows an error under the input', () => {
    const { onSubmit } = setupForm(<FormMoney name="price" amount={0} validate={positive} />)
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(input('price.amount')).toHaveAttribute('aria-invalid', 'true')
    expect(input('price.currency')).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    change('price.amount', '1')
    expect(screen.queryByText('Wrong value')).toBeNull()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ price: new Money(1, 'PLN') })
  })

  it('shows an error of the whole group until anything in it changes', () => {
    setupForm(<><FormMoney name="price" validate={() => ({ '': WRONG })} /><FormText name="text" label="Text" /></>)
    send()
    expect(screen.getByRole('group', { name: 'price' })).toContainElement(screen.getByText('Wrong value'))

    change('text', 'a')
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    change('price.currency', 'EUR')
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('checks all groups, but not the ones around an error, nor the form', () => {
    const outer = vi.fn()
    const form = vi.fn()
    setup(
      <Form validate={form} onSubmit={() => {}}>
        <FormGroup name="order" validate={outer}><FormMoney name="price" amount={0} validate={positive} /></FormGroup>
        <FormMoney name="cost" validate={() => ({ currency: OTHER })} />
        <button>Send</button>
      </Form>
    )
    send()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
    expect(screen.getByText('Other error')).toBeInTheDocument()
    expect(outer).not.toHaveBeenCalled()
    expect(form).not.toHaveBeenCalled()

    change('order.price.amount', '1')
    send()
    expect(outer).toHaveBeenCalledWith({ price: new Money(1, 'PLN') })
  })

  it('does not run when an input inside is wrong', () => {
    const validate = vi.fn()
    setupForm(<FormGroup name="group" validate={validate}><FormText required name="text" label="Text" /></FormGroup>)
    send()
    expect(validate).not.toHaveBeenCalled()
  })
})

it('shows errors of the form for the group and for its input', () => {
  setup(
    <Form validate={() => ({ price: OTHER, 'price.amount': WRONG })} onSubmit={() => {}}>
      <FormMoney name="price" />
      <button>Send</button>
    </Form>
  )
  send()
  expect(screen.getByText('Other error')).toBeInTheDocument()
  expect(screen.getByText('Wrong value')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()

  act(() => input('price.amount').form.reset())
  expect(screen.queryByText('Other error')).toBeNull()
})

describe('onChange', () => {
  it('gets the value after transform when anything inside changes', async () => {
    const onChange = vi.fn()
    setupForm(
      <>
        <FormGroup name="price" transform={({ amount, currency, tax }: RawMoney & { tax: boolean }) => `${amount} ${currency} ${tax}`} onChange={onChange}>
          <FormNumber name="amount" label="Amount" />
          <FormSelect name="currency" label="Currency" options={[{ value: 'PLN', label: 'PLN' }, { value: 'EUR', label: 'EUR' }]} />
          <FormCheckbox name="tax" label="Tax" />
        </FormGroup>
        <FormText name="text" label="Text" />
      </>
    )
    change('text', 'a')
    expect(onChange).not.toHaveBeenCalled()

    change('price.currency', 'EUR')
    change('price.amount', '5')
    await toggle('price.tax')
    expect(onChange.mock.calls).toEqual([['null EUR false'], ['5 EUR false'], ['5 EUR true']])
  })

  it('is called in the inner group and then in the outer one', () => {
    const calls: unknown[] = []
    setupForm(
      <FormGroup name="order" onChange={(order: { price: number }) => calls.push(order)}>
        <FormGroup name="price" transform={({ amount }: { amount: number }) => amount * 2} onChange={(price) => calls.push(price)}>
          <FormNumber name="amount" label="Amount" />
        </FormGroup>
      </FormGroup>
    )
    change('order.price.amount', '5')
    expect(calls).toEqual([10, { price: 10 }])
  })
})

it('does not pass an error to a new group with the same name', () => {
  const group = (key: string) => <FormGroup key={key} name="price" validate={() => ({ '': WRONG })}><FormText name="text" label="Text" /></FormGroup>
  const { rerender } = setupForm(group('a'))
  send()
  expect(screen.getByText('Wrong value')).toBeInTheDocument()

  rerender(group('b'))
  expect(screen.queryByText('Wrong value')).toBeNull()
})

it('shows the error and the help given by the page', () => {
  setupForm(<FormGroup name="group" help="Some help" error={WRONG}><FormText name="text" label="Text" /></FormGroup>)
  expect(screen.getByText('Some help')).toBeInTheDocument()
  expect(screen.getByText('Wrong value')).toBeInTheDocument()
})

it('works only inside Form', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => setup(<FormGroup name="group">text</FormGroup>)).toThrow('FormGroup "group" has to be inside Form')
  log.mockRestore()
})
