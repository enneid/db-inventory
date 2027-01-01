import { ReactNode, StrictMode, useRef, useState } from 'react'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { afterPause, ChangeStrategy, Form, FormArray, FormArrayActions, FormCheckbox, FormGroup, FormNumber, FormSelect, FormTags, FormText, onLeave, useFormDefault } from 'app-components/form'
import { change, input, OTHER as OTHER_ERROR, send, setup, WRONG } from './render-form'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

interface Item { code: string, count: number | null }
interface Model { id: number, name: string, cents: number | null, kind: number, active: boolean, tags: string[], address: { city: string }, items: Item[] }
interface Raw { name: string, price: number | null, kind: number, active: boolean, tags: string[], address: string, items: Item[] }

const MODEL: Model = { id: 1, name: 'Jan', cents: 250, kind: 2, active: true, tags: ['x'], address: { city: 'Lodz' }, items: [{ code: 'a', count: 1 }, { code: 'b', count: 2 }] }
const KINDS = [1, 2, 3].map((value) => ({ value, label: `kind ${value}` }))

const toRaw = ({ id: _id, cents, address, ...model }: Model) => ({ ...model, price: cents === null ? null : cents / 100, address: address.city })
const toModel = ({ price, address, name, ...raw }: Raw): Model =>
  ({ ...raw, id: 1, name: name.trim(), cents: price === null ? null : Math.round(price * 100), address: { city: address } })

interface PageProps {
  changeOn?: ChangeStrategy
  onlyValid?: boolean
  // what the page does with the value
  accept?: (model: Model, present: Model) => Model
  children?: ReactNode
}

let model: Model
let setModel: (model: Model) => void
const onChange = vi.fn()
const onSubmit = vi.fn()
beforeEach(() => { onChange.mockClear(); onSubmit.mockClear() })

function Page({ accept = (next) => next, children, ...props }: PageProps) {
  [model, setModel] = useState(MODEL)
  const update = (next: Model) => {
    onChange(next)
    setModel(accept(next, model))
  }
  return (
    <Form onSubmit={(values) => onSubmit(values)}>
      <FormGroup name="m" value={model} parse={toRaw} transform={toModel} onChange={update} {...props}>
        <FormText name="name" label="Name" />
        <FormNumber name="price" label="Price" step={0.01} />
        <FormSelect name="kind" label="Kind" options={KINDS} />
        <FormCheckbox name="active" label="Active" />
        <FormTags name="tags" label="Tags" />
        <FormText name="address" label="City" />
        <FormArray<Item> name="items">
          {({ rows, add, remove, move }) => (
            <>
              {rows.map(({ key, name, item }, index) => (
                <FormGroup key={key} name={name}>
                  <h2>{item.code}</h2>
                  <FormText name="code" label="Code" /><FormNumber name="count" label="Count" />
                  <button type="button" onClick={() => remove(index)}>{`remove ${index}`}</button>
                  <button type="button" onClick={() => move(index, index + 1)}>{`down ${index}`}</button>
                </FormGroup>
              ))}
              <button type="button" onClick={() => add({ code: 'new', count: null })}>add</button>
            </>
          )}
        </FormArray>
        {children}
      </FormGroup>
      <button>Send</button>
    </Form>
  )
}

const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const outside = (part: Partial<Model>) => act(() => setModel({ ...model, ...part }))
const type = (name: string, value: string) => {
  act(() => input(name).focus())
  change(name, value)
}
const press = (text: string) => fireEvent.click(screen.getByText(text))
const tags = () => Array.from(document.querySelectorAll('[data-part=item-text]'), (tag) => tag.textContent)
// what the inputs show
const shown = () => ({
  name: input('m.name').value, price: input('m.price').value, kind: input('m.kind').value, active: input('m.active').checked, tags: tags(), city: input('m.address').value,
  items: Array.from(document.querySelectorAll<HTMLInputElement>('[name$=".code"]'), (code, index) => `${code.value} ${input(`m.items.${index}.count`).value}`),
})
const shownOf = ({ name, cents, kind, active, tags, address, items }: Model) => ({
  name, price: cents === null ? '' : String(cents / 100), kind: String(kind), active, tags, city: address.city, items: items.map(({ code, count }) => `${code} ${count ?? ''}`),
})
// what the form would send
const sent = () => {
  send()
  return onSubmit.mock.lastCall[0].m
}

const OTHER: Model = { id: 1, name: 'Ola', cents: 1000, kind: 3, active: false, tags: ['y', 'z'], address: { city: 'Torun' }, items: [{ code: 'c', count: 3 }] }

describe('a change from the page', () => {
  it('goes to inputs of each type and to rows, without onChange', async () => {
    setup(<Page />)
    expect(shown()).toEqual(shownOf(MODEL))
    outside(OTHER)
    await pass(20)
    expect(shown()).toEqual(shownOf(OTHER))
    expect(onChange).not.toHaveBeenCalled()
    expect(sent()).toEqual(OTHER)
  })

  it('goes also to inputs changed by the user before, and back to an older value', async () => {
    setup(<Page />)
    change('m.name', 'Anna')
    change('m.price', '7')
    change('m.kind', '1')
    fireEvent.click(input('m.active'))
    await pass(20)
    expect(model).toMatchObject({ name: 'Anna', cents: 700, kind: 1, active: false })
    act(() => setModel(MODEL))
    await pass(20)
    expect(shown()).toEqual(shownOf(MODEL))
  })

  it('makes an input empty for null', () => {
    setup(<Page />)
    change('m.price', '7')
    outside({ cents: null })
    expect(input('m.price').value).toBe('')
  })

  it('does not disturb typing in another input', () => {
    setup(<Page />)
    type('m.name', 'Jan ')
    const element = input('m.name')
    outside({ cents: 100 })
    expect(input('m.price').value).toBe('1')
    expect(element.value).toBe('Jan ')
    expect(document.activeElement).toBe(element)
  })

  it('hides the error of the form under a changed input, and only there', () => {
    function Checked() {
      const [value, setValue] = useState({ a: '1', b: '1' })
      return (
        <Form validate={() => ({ 'g.a': WRONG, 'g.b': OTHER_ERROR })} onSubmit={() => {}}>
          <FormGroup name="g" value={value} onChange={setValue}><FormText name="a" label="A" /><FormText name="b" label="B" /></FormGroup>
          <button type="button" onClick={() => setValue({ ...value, a: '2' })}>a</button><button>Send</button>
        </Form>
      )
    }
    setup(<Checked />)
    send()
    press('a')
    expect(screen.queryByText('Wrong value')).toBeNull()
    expect(screen.getByText('Other error')).toBeVisible()
  })

  it('is not noticed when the page gives a copy', () => {
    setup(<Page changeOn={onLeave} />)
    type('m.name', 'Anna')
    outside({})
    expect(input('m.name').value).toBe('Anna')
  })
})

describe('a change by the user', () => {
  it('leaves what is typed as it is, also when the page saves a copy', () => {
    setup(<Page accept={(next) => structuredClone(next)} />)
    type('m.name', 'Ann ')
    expect(model.name).toBe('Ann')
    expect(input('m.name').value).toBe('Ann ')
  })

  it('shows what the page corrected, each time', () => {
    setup(<Page accept={(next) => ({ ...next, cents: Math.min(next.cents, 10_000) })} />)
    for (let time = 0; time < 2; time++) {
      type('m.price', '150')
      expect(input('m.price').value).toBe('100')
    }
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('shows what the page counted from another input', () => {
    setup(<Page accept={(next) => ({ ...next, address: { city: next.name } })} />)
    type('m.name', 'Anna')
    expect(input('m.address').value).toBe('Anna')
  })

  it('stays in the input when the page does not accept it, until the page gives a new object', () => {
    setup(<Page accept={(_next, present) => present} />)
    type('m.name', 'Anna')
    expect(input('m.name').value).toBe('Anna')
    outside({})
    expect(input('m.name').value).toBe('Jan')
  })

  it('does not call onChange when the value is the same', () => {
    setup(<Page />)
    type('m.name', 'Jan ')
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('with a change that waits', () => {
  it('joins the changes of different inputs', async () => {
    setup(<Page changeOn={afterPause(300)} />)
    type('m.name', 'Anna')
    outside({ cents: 100 })
    await pass(300)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(model).toEqual({ ...MODEL, name: 'Anna', cents: 100 })
  })

  it('takes the one from the page for the same input', async () => {
    setup(<Page changeOn={afterPause(300)} />)
    type('m.name', 'Anna')
    outside({ name: 'Ola' })
    await pass(300)
    expect(input('m.name').value).toBe('Ola')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps a wrong text when something else is changed', async () => {
    setup(<Page onlyValid><FormText required name="extra" label="Extra" /></Page>)
    type('m.name', 'Anna')
    outside({ cents: 100 })
    expect(onChange).not.toHaveBeenCalled()
    expect(input('m.name').value).toBe('Anna')
  })
})

describe('a change stopped by onlyValid', () => {
  const Strict = (props: PageProps) => <Page onlyValid {...props}><FormText required name="extra" label="Extra" /></Page>
  const start = (props: PageProps = {}) => {
    setup(<Strict {...props} />)
    change('m.extra', 'x')
    change('m.extra', '')
    change('m.kind', '3')
    onChange.mockClear()
  }

  it('is given when the page corrects what was wrong', () => {
    start()
    outside({ extra: 'y' } as Partial<Model>)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(model).toMatchObject({ kind: 3, extra: 'y' })
    expect(sent()).toEqual(model)
  })

  it('is given when the page corrects a control without an input', async () => {
    const onGroup = vi.fn()
    let setValue: (value: { tags: string[], kind: string }) => void
    function Tagged() {
      const [value, set] = useState({ tags: ['x'], kind: '1' })
      setValue = set
      return (
        <Form onSubmit={() => {}}>
          <FormGroup onlyValid name="g" value={value} onChange={onGroup}><FormTags required name="tags" label="Tags" /><FormText name="kind" label="Kind" /></FormGroup>
        </Form>
      )
    }
    setup(<Tagged />)
    fireEvent.click(screen.getByLabelText('Remove x'))
    await pass(20)
    change('g.kind', '2')
    expect(onGroup).not.toHaveBeenCalled()
    act(() => setValue({ tags: ['y'], kind: '1' }))
    expect(onGroup.mock.calls).toEqual([[{ tags: ['y'], kind: '2' }]])
  })

  it('stays when the page changes something else', () => {
    start()
    outside({ cents: 100 })
    expect(onChange).not.toHaveBeenCalled()
    change('m.extra', 'z')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(model).toMatchObject({ kind: 3, cents: 100, extra: 'z' })
  })

  it('is forgotten after reset, and when the page changed the same', () => {
    start()
    act(() => input('m.name').form.reset())
    outside({ cents: 100 })
    change('m.extra', '')
    outside({ extra: 'y' } as Partial<Model>)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('is given by an array too', () => {
    const onItems = vi.fn()
    let setItems: (items: string[]) => void
    function Items() {
      const [items, set] = useState(['a', 'b'])
      setItems = set
      return (
        <Form onSubmit={() => {}}>
          <FormArray<string> onlyValid name="items" value={items} onChange={onItems}>
            {({ rows }) => rows.map(({ key, name }) => <FormText required key={key} name={name} label="Item" />)}
          </FormArray>
        </Form>
      )
    }
    setup(<Items />)
    change('items.1', '')
    change('items.0', 'x')
    act(() => setItems(['a', 'c']))
    expect(onItems.mock.calls).toEqual([[['x', 'c']]])
  })

  it('waits with the next change', async () => {
    setup(<Strict changeOn={afterPause(300)} />)
    change('m.kind', '3')
    await pass(300)
    type('m.name', 'An')
    outside({ extra: 'y' } as Partial<Model>)
    expect(onChange).not.toHaveBeenCalled()
    await pass(300)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(model).toMatchObject({ name: 'An', kind: 3, extra: 'y' })
  })
})

describe('rows', () => {
  const codes = () => shown().items.map((item) => item.split(' ')[0])
  const titles = () => screen.queryAllByRole('heading').map((title) => title.textContent)

  it('are added, removed and changed in place, and keep the focus', () => {
    setup(<Page />)
    const element = input('m.items.0.code')
    type('m.items.0.code', 'typed')
    outside({ items: [{ code: 'p', count: 1 }, { code: 'q', count: 2 }, { code: 'r', count: 3 }] })
    expect(codes()).toEqual(['p', 'q', 'r'])
    expect(titles()).toEqual(['p', 'q', 'r'])
    expect(document.activeElement).toBe(element)
    outside({ items: [{ code: 'q', count: 2 }] })
    expect(shown().items).toEqual(['q 2'])
    expect(sent().items).toEqual([{ code: 'q', count: 2 }])
  })

  it('can be changed by both sides in turn', () => {
    setup(<Page />)
    press('remove 0')
    press('add')
    press('down 0')
    expect(model.items.map(({ code }) => code)).toEqual(['new', 'b'])
    outside({ items: [...model.items, { code: 'z', count: 0 }] })
    change('m.items.1.code', 'B')
    press('remove 0')
    expect(model.items).toEqual([{ code: 'B', count: 2 }, { code: 'z', count: 0 }])
    act(() => setModel(MODEL))
    expect(codes()).toEqual(['a', 'b'])
  })

  it('go away when the page does not accept them, each time', () => {
    setup(<Page accept={(next, present) => ({ ...next, items: present.items })} />)
    for (let time = 0; time < 2; time++) {
      press('add')
      expect(codes()).toEqual(['a', 'b'])
      press('remove 0')
      expect(codes()).toEqual(['a', 'b'])
      change('m.items.1.code', 'typed')
      expect(codes()).toEqual(['a', 'b'])
    }
  })

  it('take all items from the page when a change of the rows still waits', async () => {
    setup(<Page changeOn={afterPause(300)} />)
    press('remove 0')
    outside({ items: [{ code: 'a', count: 1 }, { code: 'B', count: 2 }] })
    await pass(300)
    expect(codes()).toEqual(['a', 'B'])
    expect(onChange).not.toHaveBeenCalled()
  })

  it.each([
    ['moved', () => press('down 0')],
    ['replaced', () => { press('remove 0'); press('add') }],
  ])('take all items from the page also when as many of them wait: %s', async (_name, changeRows) => {
    setup(<Page changeOn={afterPause(300)} />)
    changeRows()
    outside({ items: [{ code: 'A', count: 1 }, { code: 'b', count: 2 }] })
    await pass(300)
    expect(codes()).toEqual(['A', 'b'])
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keep what is typed in them while they wait and the page changes something else', async () => {
    setup(<Page changeOn={afterPause(300)} />)
    press('remove 0')
    change('m.items.0.code', 'typed')
    press('add')
    change('m.items.1.code', 'second')
    press('down 0')
    outside({ cents: 100 })
    expect(codes()).toEqual(['second', 'typed'])
    expect(titles()).toEqual(['new', 'b'])
    await pass(300)
    expect(model).toMatchObject({ cents: 100, items: [{ code: 'second' }, { code: 'typed', count: 2 }] })
  })

  it('follow the page also after an action that changes nothing', () => {
    setup(<Page changeOn={afterPause(300)} />)
    press('add')
    press('down 2')
    outside({ items: [{ code: 'A', count: 1 }, { code: 'b', count: 2 }] })
    outside({ cents: 100 })
    expect(codes()).toEqual(['A', 'b'])
  })

  it('keep the focus when the page knows the new order, also of two arrays changed together', async () => {
    let change: (value: { a: string[], b: string[] }) => void
    function Two() {
      const [value, setValue] = useState({ a: ['a', 'x'], b: ['b', 'x'] })
      change = setValue
      const arrays = useRef<Record<string, FormArrayActions<string>>>({})
      return (
        <Form onSubmit={() => {}}>
          <FormGroup name="g" value={value} onChange={setValue}>
            {['a', 'b'].map((name) => (
              <FormArray<string> key={name} name={name} ref={(actions) => { arrays.current[name] = actions }}>
                {({ rows }) => rows.map(({ key, name }) => <FormText key={key} name={name} label="Item" />)}
              </FormArray>
            ))}
          </FormGroup>
          <button type="button" onClick={() => ['a', 'b'].forEach((name) => arrays.current[name].move(0, 1))}>swap</button>
        </Form>
      )
    }
    setup(<Two />)
    press('swap')
    const elements = ['g.a.0', 'g.b.0'].map(input)
    act(() => change({ a: ['p', 'q'], b: ['r', 's'] }))
    expect(elements.map(({ value }) => value)).toEqual(['p', 'r'])
    expect(['g.a.0', 'g.b.0'].map(input)).toEqual(elements)
    expect(elements.every((element) => element.isConnected)).toBe(true)
  })

  it('keep their elements when the page corrects the change that moved them', () => {
    setup(<Page accept={(next) => ({ ...next, items: next.items.map((item) => ({ ...item, count: 9 })) })} />)
    const element = input('m.items.0.code')
    press('down 0')
    expect(shown().items).toEqual(['b 9', 'a 9'])
    expect(input('m.items.1.code')).toBe(element)
  })

  it('keep their elements after reset and after two equal ones were moved', async () => {
    setup(<Page changeOn={afterPause(300)} />)
    press('down 0')
    act(() => input('m.name').form.reset())
    const first = input('m.items.0.code')
    outside({ items: [{ code: 'e', count: 1 }, { code: 'e', count: 1 }] })
    expect(input('m.items.0.code')).toBe(first)
    press('down 0')
    await pass(300)
    outside({ items: [{ code: 'f', count: 1 }, { code: 'e', count: 1 }] })
    expect(input('m.items.1.code')).toBe(first)
  })

  it('stay when something else is changed, also the ones that transform leaves out', () => {
    function Filtered() {
      const [value, setValue] = useState({ items: ['a'], other: 'x' })
      return (
        <Form onSubmit={() => {}}>
          <FormGroup name="g" value={value} transform={(raw: typeof value) => ({ ...raw, items: raw.items.filter(Boolean) })} onChange={setValue}>
            <FormText name="other" label="Other" />
            <FormArray<string> name="items">
              {({ rows, add }) => <>{rows.map(({ key, name }) => <FormText key={key} name={name} label="Item" />)}<button type="button" onClick={() => add('')}>add</button></>}
            </FormArray>
          </FormGroup>
          <button type="button" onClick={() => setValue({ ...value, other: 'y' })}>other</button>
          <button type="button" onClick={() => setValue({ ...value, items: ['p', 'q'] })}>items</button>
          <button type="button" onClick={() => setValue({ ...value, items: ['r', 's'] })}>next</button>
        </Form>
      )
    }
    setup(<Filtered />)
    const items = () => Array.from(document.querySelectorAll<HTMLInputElement>('[name^="g.items."]'), ({ value }) => value)
    press('add')
    press('other')
    expect(items()).toEqual(['a', ''])
    press('add')
    press('items')
    expect(items()).toEqual(['p', 'q'])
    press('add')
    act(() => input('g.other').form.reset())
    const element = input('g.items.0')
    press('next')
    expect(items()).toEqual(['r', 's'])
    expect(input('g.items.0')).toBe(element)
  })

  it('work with value of the array itself', () => {
    interface Size { name: string, count: number }
    function Sizes() {
      const [sizes, setSizes] = useState<Record<string, number>>({ s: 1 })
      return (
        <Form onSubmit={() => {}}>
          <FormArray<Size, Size, Record<string, number>>
            name="sizes"
            value={sizes}
            parse={(sizes) => Object.entries(sizes).map(([name, count]) => ({ name, count }))}
            transform={(rows) => Object.fromEntries(rows.map(({ name, count }) => [name, count]))}
            onChange={setSizes}
          >
            {({ rows }) => rows.map(({ key, name }) => <FormGroup key={key} name={name}><FormText name="name" label="Name" /><FormNumber name="count" label="Count" /></FormGroup>)}
          </FormArray>
          <output>{JSON.stringify(sizes)}</output>
          <button type="button" onClick={() => setSizes({ ...sizes, m: 5 })}>m</button>
        </Form>
      )
    }
    setup(<Sizes />)
    change('sizes.0.count', '2')
    press('m')
    expect(input('sizes.1.count').value).toBe('5')
    change('sizes.1.count', '6')
    expect(screen.getByRole('status')).toHaveTextContent('{"s":2,"m":6}')
  })
})

describe('form.reset()', () => {
  it('goes back to the present value, not to the first one, without onChange', async () => {
    setup(<Page changeOn={onLeave} />)
    outside(OTHER)
    await pass(20)
    type('m.name', 'typed')
    change('m.kind', '1')
    fireEvent.click(input('m.active'))
    press('add')
    await pass(20)
    onChange.mockClear()
    const before = model
    act(() => input('m.name').form.reset())
    await pass(20)
    expect(shown()).toEqual(shownOf(before))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not call onChange of a checkbox', async () => {
    const onChange = vi.fn()
    setup(<Form onSubmit={() => {}}><FormCheckbox name="a" label="A" onChange={onChange} /></Form>)
    fireEvent.click(input('a'))
    await pass(20)
    act(() => input('a').form.reset())
    await pass(20)
    expect(onChange.mock.calls).toEqual([[true]])
    expect(input('a').checked).toBe(false)
  })
})

it('leaves an input with value of its own to the page', () => {
  setup(<Page><FormText name="name" label="Own" value="own" /></Page>)
  outside({ name: 'Ola' })
  expect(screen.getByLabelText('Own')).toHaveValue('own')
})

it('gives a wrong value from the page to validate', () => {
  function Wrong() {
    const [value, setValue] = useState({ a: 'ok' })
    return (
      <Form onSubmit={onSubmit}>
        <FormGroup name="g" value={value} onChange={setValue}><FormTags name="t" label="T" /><FormText name="a" label="A" validate={(text) => text === 'bad' ? WRONG : null} /></FormGroup>
        <button type="button" onClick={() => setValue({ a: 'bad' })}>bad</button><button>Send</button>
      </Form>
    )
  }
  setup(<Wrong />)
  press('bad')
  send()
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.getByText('Wrong value')).toBeVisible()
})

it('gives the present value to useFormDefault', () => {
  const Title = () => <h1>{useFormDefault<string>('name')}</h1>
  setup(<Page><Title /></Page>)
  outside({ name: 'Ola' })
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ola')
})

describe('an input inside', () => {
  let setValue: (value: { a: string }) => void
  const setupInput = (field: ReactNode, parse?: (value: { a: string }) => { a: string }) => {
    function Small() {
      const [value, set] = useState({ a: '1' })
      setValue = set
      return <Form onSubmit={() => {}}><FormGroup name="g" value={value} parse={parse} onChange={set}>{field}</FormGroup></Form>
    }
    setup(<Small />)
  }

  it('forgets its own change that waits, when the page gives another value', async () => {
    const onText = vi.fn()
    setupInput(<FormText name="a" label="A" changeOn={afterPause(300)} onChange={onText} />)
    type('g.a', '2')
    act(() => setValue({ a: '3' }))
    await pass(300)
    expect(onText).not.toHaveBeenCalled()
  })

  it('does not follow the page when it has defaultValue', () => {
    setupInput(<FormText name="a" label="A" defaultValue="own" />)
    expect(input('g.a').value).toBe('own')
    change('g.a', 'typed')
    act(() => setValue({ a: '3' }))
    expect(input('g.a').value).toBe('typed')
  })

  it('stays as it is for a copy of the known value, without parse', () => {
    const parse = vi.fn((value: { a: string }) => value)
    setupInput(<FormText name="a" label="A" />, parse)
    parse.mockClear()
    act(() => setValue({ a: '1' }))
    expect(parse).not.toHaveBeenCalled()
  })
})

// The page and the user change rows while changes wait or something is wrong. Each code is used once, so a mixed row is visible.
describe.each([1, 2, 3, 4, 5, 6])('random changes of rows that wait, seed %i', (seed) => {
  it('do not lose or repeat a row', async () => {
    const random = randomOf(seed)
    setup(<Page changeOn={seed % 2 ? afterPause(300) : undefined} onlyValid><FormText required name="extra" label="Extra" /></Page>)
    change('m.extra', 'x')
    await pass(300)
    let next = 0
    const rows = () => shown().items.map((item) => item.split(' '))
    const operations = [
      () => press('add'),
      () => { if (rows().length) press(`remove ${random(rows().length)}`) },
      () => { if (rows().length) press(`down ${random(rows().length)}`) },
      () => change('m.extra', random(2) ? '' : 'x'),
      () => outside({ extra: `y${++next}` } as Partial<Model>),
      () => pass(random(400)),
      () => {
        if (!model.items.length) return
        const { code } = model.items[random(model.items.length)]
        const count = ++next + 100
        outside({ items: model.items.map((item) => item.code === code ? { ...item, count } : item) })
        expect(rows()).toContainEqual([code, String(count)])
      },
    ]
    for (let step = 0; step < 80; step++) {
      await operations[random(operations.length)]()
      // a new row gets a code of its own
      rows().forEach(([code], index) => { if (code === 'new') change(`m.items.${index}.code`, `n${++next}`) })
      const codes = rows().map(([code]) => code)
      expect(new Set(codes).size).toBe(codes.length)
      if (random(3)) continue
      await pass(300)
      if (input('m.extra').value) expect(sent()).toEqual(model)
    }
  })
})

// a small generator with a seed, so a failure can be repeated
function randomOf(seed: number) {
  let state = seed
  return (limit: number) => {
    state = (state * 1103515245 + 12345) % 2147483648
    return Math.floor(state / 65536) % limit
  }
}

describe.each([1, 2, 3, 4, 5, 6])('random changes from both sides, seed %i', (seed) => {
  it('give the same in the inputs, in the page and in a model of the test', async () => {
    const random = randomOf(seed)
    const page = <Page />
    setup(seed % 2 ? <StrictMode>{page}</StrictMode> : page)
    let expected = MODEL
    const history = [MODEL]
    const row = () => random(Math.max(expected.items.length, 1))
    const withRow = (index: number, part: Partial<Item>) => ({ ...expected, items: expected.items.map((item, place) => place === index ? { ...item, ...part } : item) })

    const operations: (() => Model)[] = [
      () => { const name = `n${random(9)}`; change('m.name', name); return { ...expected, name } },
      () => { const price = random(9); change('m.price', String(price)); return { ...expected, cents: price * 100 } },
      () => { change('m.price', ''); return { ...expected, cents: null } },
      () => { const kind = random(3) + 1; change('m.kind', String(kind)); return { ...expected, kind } },
      () => { fireEvent.click(input('m.active')); return { ...expected, active: !expected.active } },
      () => { press('add'); return { ...expected, items: [...expected.items, { code: 'new', count: null }] } },
      () => {
        if (!expected.items.length) return expected
        const index = row()
        press(`remove ${index}`)
        return { ...expected, items: expected.items.toSpliced(index, 1) }
      },
      () => {
        if (expected.items.length < 2) return expected
        const index = random(expected.items.length - 1)
        press(`down ${index}`)
        return { ...expected, items: expected.items.toSpliced(index, 1).toSpliced(index + 1, 0, expected.items[index]) }
      },
      () => {
        if (!expected.items.length) return expected
        const [index, code] = [row(), `c${random(9)}`]
        change(`m.items.${index}.code`, code)
        return withRow(index, { code })
      },
      ...[
        () => ({ ...expected, name: `p${random(9)}`, tags: [`t${random(3)}`] }),
        () => ({ ...expected, cents: random(5) * 100, active: !expected.active, kind: random(3) + 1 }),
        () => ({ ...expected, address: { city: `c${random(9)}` } }),
        () => ({ ...expected, items: expected.items.toReversed() }),
        () => ({ ...expected, items: [{ code: `p${random(9)}`, count: 1 }, ...expected.items] }),
        () => ({ ...expected, items: expected.items.slice(1) }),
        () => withRow(row(), { count: random(9) }),
        () => structuredClone(expected),
        () => history[random(history.length)],
      ].map((make) => () => {
        const next = make()
        act(() => setModel(next))
        return next
      }),
      () => { act(() => input('m.name').form.reset()); return expected },
    ]
    for (let step = 0; step < 60; step++) {
      expected = operations[random(operations.length)]()
      await pass(20)
      history.push(expected)
      expect(model).toEqual(expected)
      expect(shown()).toEqual(shownOf(expected))
      expect(sent()).toEqual(expected)
    }
    cleanup()
  })
})
