import { StrictMode } from 'react'
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Form, FormArray, FormCheckbox, FormGroup, FormNumber, FormSelect, FormTags, FormText, useFormDefault } from 'app-components/form'
import { change, input, send, setup, setupForm } from './render-form'

class Money {
  constructor(public amount: number, public currency: string) {}
}
interface RawMoney { amount: number, currency: string }

const toMoney = ({ amount, currency }: RawMoney) => new Money(amount * 100, currency)
const fromMoney = ({ amount, currency }: Money): RawMoney => ({ amount: amount / 100, currency })
const CURRENCIES = [{ value: 'PLN', label: 'PLN' }, { value: 'EUR', label: 'EUR' }]

const MoneyInputs = () => (
  <>
    <FormNumber name="amount" label="Amount" />
    <FormSelect name="currency" label="Currency" options={CURRENCIES} />
  </>
)

describe('parse of an input', () => {
  it('is the opposite of transform', () => {
    const { onSubmit } = setupForm(<FormNumber name="price" label="Price" defaultValue={250} parse={(cents) => cents / 100} transform={(value) => value * 100} />)
    expect(input('price')).toHaveValue(2.5)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ price: 250 })
  })

  it('works with another type, and after reset', () => {
    const { onSubmit } = setupForm(
      <FormTags name="tags" label="Tags" defaultValue="a,b" transform={(tags: string[]) => tags.join(',')} parse={(text) => text.split(',')} />
    )
    send()
    act(() => input('tags').form.reset())
    send()
    expect(onSubmit.mock.calls).toEqual([[{ tags: 'a,b' }], [{ tags: 'a,b' }]])
  })

  it('is not called for null, own or from the form', () => {
    const parse = vi.fn((cents: number) => cents / 100)
    const transform = (value: number) => value === null ? null : value * 100
    const { onSubmit } = setupForm(
      <>
        <FormNumber name="own" label="Own" defaultValue={null} parse={parse} transform={transform} />
        <FormGroup name="group" defaultValue={{ price: null }}><FormNumber name="price" label="Price" parse={parse} transform={transform} /></FormGroup>
      </>
    )
    expect(parse).not.toHaveBeenCalled()
    expect(input('own')).toHaveValue(null)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ own: null, group: { price: null } })
  })
})

describe('defaultValue of a group', () => {
  it('goes through parse to the inputs, and the same value comes back', () => {
    const { onSubmit } = setupForm(<FormGroup name="price" defaultValue={new Money(250, 'EUR')} parse={fromMoney} transform={toMoney}><MoneyInputs /></FormGroup>)
    expect(input('price.amount')).toHaveValue(2.5)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ price: new Money(250, 'EUR') })
  })

  it('gives empty inputs for null and for what is missing', () => {
    const parse = vi.fn(fromMoney)
    setupForm(
      <>
        <FormGroup name="none" defaultValue={null} parse={parse} transform={toMoney}><MoneyInputs /></FormGroup>
        <FormGroup name="part" defaultValue={{ text: null }}><FormText name="text" label="Text" /><FormCheckbox name="box" label="Box" /></FormGroup>
      </>
    )
    expect(parse).not.toHaveBeenCalled()
    expect(input('none.amount')).toHaveValue(null)
    expect(input('none.currency')).toHaveValue('PLN')
    expect(input('part.text')).toHaveValue('')
    expect(input('part.box')).not.toBeChecked()
  })
})

describe('defaultValue of a form', () => {
  interface Order { code: string, address: { city: string }, price: Money, items: { code: string }[], sizes: string[] }
  const ORDER: Order = { code: 'A', address: { city: 'Lodz' }, price: new Money(100, 'EUR'), items: [{ code: 'x' }, { code: 'y' }], sizes: ['s', 'm'] }

  const Inputs = () => (
    <>
      <FormText name="code" label="Code" />
      <FormText name="address.city" label="City" />
      <FormGroup name="price" parse={fromMoney} transform={toMoney}><MoneyInputs /></FormGroup>
      <FormArray<{ code: string }> name="items">
        {({ rows, add, remove, move }) => (
          <>
            {rows.map(({ key, name }, index) => (
              <FormGroup key={key} name={name}>
                <FormText name="code" label="Item" />
                <button type="button" onClick={() => remove(index)}>{`remove ${index}`}</button>
                <button type="button" onClick={() => move(index, index + 1)}>{`down ${index}`}</button>
              </FormGroup>
            ))}
            <button type="button" onClick={() => add({ code: 'new' })}>add</button>
          </>
        )}
      </FormArray>
      <FormArray name="sizes">{({ rows }) => rows.map(({ key, name }) => <FormText key={key} name={name} label="Size" />)}</FormArray>
      <button>Send</button>
    </>
  )
  const setupOrder = () => {
    const onSubmit = vi.fn()
    setup(<StrictMode><Form defaultValue={ORDER} onSubmit={(order: Order) => onSubmit(order)}><Inputs /></Form></StrictMode>)
    return onSubmit
  }
  const press = (text: string) => fireEvent.click(screen.getByText(text))
  const codes = () => [0, 1, 2].map((index) => input(`items.${index}.code`)?.value)

  it('goes to groups and arrays at any depth, and the same value comes back', () => {
    const onSubmit = setupOrder()
    send()
    expect(onSubmit).toHaveBeenCalledWith(ORDER)
  })

  it('stays with its row', () => {
    setupOrder()
    press('remove 0')
    press('add')
    expect(codes()).toEqual(['y', 'new', undefined])
    press('down 0')
    expect(codes()).toEqual(['new', 'y', undefined])
  })

  it('comes back after reset', () => {
    const onSubmit = setupOrder()
    change('address.city', 'Torun')
    press('remove 0')
    press('add')
    act(() => input('code').form.reset())
    send()
    expect(onSubmit).toHaveBeenCalledWith(ORDER)
  })

  it('goes through parse and transform of the form', () => {
    const onSubmit = vi.fn()
    setup(
      <Form
        defaultValue="Jan Nowak"
        parse={(name) => ({ first: name.split(' ')[0], last: name.split(' ')[1] })}
        transform={({ first, last }: { first: string, last: string }) => `${first} ${last}`}
        onSubmit={(name) => onSubmit(name)}
      >
        <FormText name="first" label="First" /><FormText name="last" label="Last" /><button>Send</button>
      </Form>
    )
    change('first', 'Anna')
    send()
    expect(onSubmit).toHaveBeenCalledWith('Anna Nowak')
  })

  it('does not replace defaultValue of an input', () => {
    setup(<Form defaultValue={{ a: 'form' }} onSubmit={() => {}}><FormText name="a" label="A" defaultValue="own" /></Form>)
    expect(input('a')).toHaveValue('own')
  })
})

describe('parse of an array', () => {
  it('makes the rows of any value', () => {
    const { onSubmit } = setupForm(
      <FormArray
        name="sizes"
        defaultValue={{ s: 1, m: 2 }}
        parse={(sizes) => Object.entries(sizes).map(([name, count]) => ({ name, count }))}
        transform={(rows: { name: string, count: number }[]): Record<string, number> => Object.fromEntries(rows.map(({ name, count }) => [name, count]))}
      >
        {({ rows }) => rows.map(({ key, name }) => <FormGroup key={key} name={name}><FormText name="name" label="Name" /><FormNumber name="count" label="Count" /></FormGroup>)}
      </FormArray>
    )
    change('sizes.0.count', '5')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ sizes: { s: 5, m: 2 } })
  })
})

it('gives what the group started with, not what was typed', () => {
  const Title = () => <h1>{useFormDefault<{ city: string }>('address').city}</h1>
  setupForm(<FormGroup name="person" defaultValue={{ address: { city: 'Lodz' } }}><Title /><FormText name="address.city" label="City" /></FormGroup>)
  change('person.address.city', 'Torun')
  expect(screen.getByRole('heading')).toHaveTextContent('Lodz')
})
