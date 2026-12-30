import { ChakraProvider, defaultSystem, Table } from '@chakra-ui/react'
import { setupI18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { container } from 'tsyringe'
import { describe, expect, it } from 'vitest'
import { FormText } from 'app-components/form'
import { ResourceList } from 'app-components/resource-list'
import { useListParams } from 'app-libs/use-list-params'
import { CRUD, CrudBase } from 'app-services/cruds/crud-base'
import { Registry } from 'app-web/registry'

interface Item { id: number }
type Params = Record<string, unknown>

// 45 records; the filter "search" leaves the ones with this text in the id
class ItemCruds extends CrudBase<Item> {
  module = 'test'
  resouce = 'items'
  requests_: Params[] = []

  find({ search }: Params) {
    return Array.from({ length: 45 }, (_, index) => ({ id: index + 1 })).filter(({ id }) => !search || String(id).includes(String(search)))
  }
  async fetchIndex(params: Params) {
    this.requests_.push(params)
    const offset = Number(params.offset)
    return this.find(params).slice(offset, offset + Number(params.limit))
  }
  async fetchCount(params: Params) { return this.find(params).length }
  fetchEdit(): Promise<Item> { throw new Error('not used') }
  fetchDraft(): Promise<Item> { throw new Error('not used') }
}

const Header = () => <Table.Row><Table.ColumnHeader>Id</Table.ColumnHeader></Table.Row>
const Row = ({ record }: { record: Item }) => <Table.Row><Table.Cell data-testid="id">{record.id}</Table.Cell></Table.Row>
const Filters = () => <FormText name="search" label="Search" defaultValue={useListParams().filters.search} />

function open(path: string, params?: Params) {
  const cruds = new ItemCruds(null, null)
  const registry = container.createChildContainer()
  registry.registerInstance(CRUD, cruds)
  const router = createMemoryRouter([{ path: '/items', element: <ResourceList header={Header} row={Row} params={params} filters={<Filters />} /> }], { initialEntries: [path] })
  render(
    <ChakraProvider value={defaultSystem}><I18nProvider i18n={setupI18n({ locale: 'en', messages: { en: {} } })}>
      <QueryClientProvider client={new QueryClient()}><Registry value={registry}><RouterProvider router={router} /></Registry></QueryClientProvider>
    </I18nProvider></ChakraProvider>
  )
  return { cruds, router, address: () => router.state.location.pathname + router.state.location.search }
}

const ids = () => screen.queryAllByTestId('id').map((cell) => Number(cell.textContent))
const search = () => document.querySelector<HTMLInputElement>('[name="search"]')
const type = (value: string) => fireEvent.change(search(), { target: { value } })
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

describe('ResourceList', () => {
  it('shows pages and keeps the page in the address', async () => {
    const { address } = open('/items')
    await waitFor(() => expect(ids()).toEqual(range(1, 20)))
    await screen.findByText('Total: 45')

    fireEvent.click(screen.getByText('3', { selector: 'button' }))
    await waitFor(() => expect(ids()).toEqual(range(41, 45)))
    expect(address()).toBe('/items?page=3')

    fireEvent.click(screen.getByLabelText('Previous page'))
    await waitFor(() => expect(ids()).toEqual(range(21, 40)))
    expect(address()).toBe('/items?page=2')
  })

  it('reads the page and filters from the address', async () => {
    open('/items?search=4&page=1')
    await waitFor(() => expect(ids()).toEqual([4, 14, 24, 34, ...range(40, 45)]))
    expect(search().value).toBe('4')
    // one page needs no buttons
    expect(screen.queryByLabelText('Next page')).toBeNull()
  })

  it.each(['99', '-1', 'x'])('shows an existing page for page=%s', async (page) => {
    open(`/items?page=${page}`)
    await waitFor(() => expect(ids()).toEqual(page === '99' ? range(41, 45) : range(1, 20)))
  })

  it('filters while typing, from the first page, and keeps the focus', async () => {
    const { address, cruds } = open('/items?page=2')
    await waitFor(() => expect(ids()).toEqual(range(21, 40)))
    const input = search()
    input.focus()

    type('4')
    type('45')
    await waitFor(() => expect(ids()).toEqual([45]))

    expect(address()).toBe('/items?search=45')
    expect(search()).toBe(input)
    expect(document.activeElement).toBe(input)
    // only the last text was sent
    expect(cruds.requests_.some((params) => params.search === '4')).toBe(false)

    type('')
    await waitFor(() => expect(ids()).toEqual(range(1, 20)))
    expect(address()).toBe('/items')
  })

  it('the inputs follow the back button', async () => {
    const { router } = open('/items?search=4')
    await waitFor(() => expect(ids()).toHaveLength(10))
    await act(() => router.navigate('/items'))
    expect(search().value).toBe('')
    await act(() => router.navigate(-1))
    expect(search().value).toBe('4')
  })

  it('says that nothing was found and keeps the filters', async () => {
    open('/items?search=x')
    await screen.findByText('No records')
    expect(search().value).toBe('x')
  })

  it('params win with the address', async () => {
    open('/items?search=1', { search: '45' })
    await waitFor(() => expect(ids()).toEqual([45]))
  })
})
