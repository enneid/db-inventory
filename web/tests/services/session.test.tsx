import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { setupI18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { focusManager, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { container } from 'tsyringe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthGate } from 'app-components/auth-gate'
import { AuthService } from 'app-services/auth-service'
import { RequestService } from 'app-services/request-service'
import type { UriParams } from 'app-services/url-provider'
import { UrlProvider } from 'app-services/url-provider'
import { queryClient } from 'app-web/query-client'
import { Registry } from 'app-web/registry'

const MINUTE = 60_000
const LIFETIME = 15 * MINUTE

const uri = (url: string): UriParams => ({ url, method: url == 'list' ? 'get' : 'post', params: {}, options: {} })

// Like the API: the access token expires, the refresh token does not until `loggedIn` is false.
class Api {
  loggedIn = true
  tokenUntil = 0
  down = false
  rejectAll = false
  refreshBroken = false
  // how long the answer takes, by address
  delay: Record<string, number> = {}
  calls: string[] = []

  count = (url: string) => this.calls.filter((call) => call == url).length

  fetch = async (url: string) => {
    this.calls.push(url)
    if (this.down) throw new TypeError('Failed to fetch')
    if (url == 'refresh' && this.refreshBroken) return new Response('{}', { status: 502 })
    if (url == 'login') this.loggedIn = true
    if (url == 'logout') { this.loggedIn = false; this.tokenUntil = 0; return new Response(null, { status: 204 }) }
    if (url == 'login' || url == 'refresh') {
      // other requests are sent and rejected in the meantime
      await new Promise((resolve) => setTimeout(resolve, 10))
      if (!this.loggedIn) return new Response('{}', { status: 401 })
      this.tokenUntil = Date.now() + LIFETIME
      return Response.json({ id: 1, username: 'JAN', role: 'USER', expires_in: LIFETIME / 1000 })
    }
    // the token is checked when the request comes, not when the answer is ready
    const rejected = this.rejectAll || Date.now() >= this.tokenUntil
    if (this.delay[url]) await new Promise((resolve) => setTimeout(resolve, this.delay[url]))
    if (rejected) return new Response('{}', { status: 401 })
    return Response.json([`${url} loaded`])
  }
}

let api: Api
let requests: RequestService

function Page() {
  const list = useQuery({ ...requests.query<string[]>(uri('list')), staleTime: 0 })
  const save = useMutation({ mutationFn: () => requests.fetch(uri('save')) })
  const { data: user } = new AuthService({ getApiUri: uri } as unknown as UrlProvider, requests).useCurrentUser()
  return <>
    <p>{user?.username}</p>
    <p>{list.data?.[0]}</p>
    <button onClick={() => save.mutate()}>save</button>
    <p>{save.status}</p>
  </>
}

function Other() {
  const other = useQuery({ ...requests.query<string[]>(uri('other')), staleTime: 0 })
  return <p>{other.status}: {other.data?.[0]}</p>
}

const reload = () => act(async () => { void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] != 'auth' }) })
const allLoaded = () => queryClient.getQueryCache().getAll().every(({ state }) => state.status == 'success')

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const shown = (text: string) => screen.queryByText(text) !== null
const loginShown = () => screen.queryByLabelText(/password/i) !== null

async function open(more?: ReactNode) {
  requests = new RequestService()
  const registry = container.createChildContainer()
  registry.registerInstance(AuthService, new AuthService({ getApiUri: uri } as unknown as UrlProvider, requests))
  render(
    <ChakraProvider value={defaultSystem}><I18nProvider i18n={setupI18n({ locale: 'en', messages: { en: {} } })}>
      <QueryClientProvider client={queryClient}><Registry value={registry}><AuthGate><Page />{more}</AuthGate></Registry></QueryClientProvider>
    </I18nProvider></ChakraProvider>
  )
  await wait(100)
}

// the time passes, but the timers do not run
async function sleepAndWakeUp(ms: number) {
  focusManager.setFocused(false)
  vi.setSystemTime(Date.now() + ms)
  act(() => focusManager.setFocused(true))
  await wait(100)
}

beforeEach(() => {
  vi.useFakeTimers()
  api = new Api()
  vi.stubGlobal('fetch', api.fetch)
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  focusManager.setFocused(undefined)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('session', () => {
  it('starts with a refresh, so an expired access token does not matter', async () => {
    await open()
    expect(shown('JAN') && shown('list loaded')).toBe(true)
    expect(api.calls).toEqual(['refresh', 'list'])
  })

  it('shows the login form without a session', async () => {
    api.loggedIn = false
    await open()
    expect(loginShown()).toBe(true)
    // no timer for nobody
    await wait(LIFETIME * 2)
    expect(api.calls).toEqual(['refresh'])
  })

  it('is refreshed once before the token expires, also in the background', async () => {
    await open()
    focusManager.setFocused(false)
    await wait(11 * MINUTE)
    expect(api.count('refresh')).toBe(1)
    await wait(2 * MINUTE)
    expect(api.count('refresh')).toBe(2)
    await wait(12 * MINUTE)
    expect(api.count('refresh')).toBe(3)
    expect(Date.now()).toBeLessThan(api.tokenUntil)
  })

  it('ends when the refresh is rejected', async () => {
    await open()
    api.loggedIn = false
    await wait(13 * MINUTE)
    expect(loginShown()).toBe(true)
  })

  it('is not brought back by a refresh that was in progress during the logout', async () => {
    await open()
    const auth = new AuthService({ getApiUri: uri } as unknown as UrlProvider, requests)
    let answer: () => void
    const late = new Promise<void>((resolve) => { answer = resolve })
    vi.stubGlobal('fetch', async (url: string) => {
      const response = await api.fetch(url)
      if (url == 'refresh') await late
      return response
    })
    function Logout() {
      const { mutate } = auth.useLogout()
      return <button onClick={() => mutate()}>logout</button>
    }
    render(<QueryClientProvider client={queryClient}><Logout /></QueryClientProvider>)

    await wait(12.5 * MINUTE)
    fireEvent.click(screen.getByText('logout'))
    await wait(100)
    const before = api.calls.length
    answer()
    await wait(100)
    expect(loginShown()).toBe(true)
    // the page did not come back even for a moment
    expect(api.calls.length).toBe(before)
  })

  it('lasts when the API does not answer for a moment', async () => {
    await open()
    api.down = true
    // the refresh after 12 minutes fails, and so do all its retries (about 7 s)
    await wait(12.5 * MINUTE)
    expect(shown('JAN')).toBe(true)
    api.down = false
    // longer than the token from the start is valid
    await wait(3 * MINUTE)
    expect(Date.now()).toBeLessThan(api.tokenUntil)
    expect(shown('JAN')).toBe(true)
  })

  it('is refreshed after the computer was asleep, and the rejected data is loaded again', async () => {
    await open()
    await sleepAndWakeUp(60 * MINUTE)
    expect(api.count('refresh')).toBe(2)
    // loaded, rejected after waking up, loaded again
    expect(api.count('list')).toBe(3)
    expect(shown('JAN') && shown('list loaded')).toBe(true)
    expect(allLoaded()).toBe(true)
  })

  it('loads again also a request rejected while the others are being loaded again', async () => {
    await open(<Other />)
    // the token expires, but the timers do not run
    vi.setSystemTime(Date.now() + 60 * MINUTE)
    api.delay = { other: 500 }
    await reload()
    await wait(5)
    api.delay.list = 2000
    await wait(5000)
    expect(allLoaded()).toBe(true)
    expect(shown('JAN') && shown('success: other loaded')).toBe(true)
  })

  it('loads the rejected data after a later refresh, when the first one fails', async () => {
    await open()
    vi.setSystemTime(Date.now() + 60 * MINUTE)
    api.refreshBroken = true
    await reload()
    await wait(10_000)
    expect(shown('JAN')).toBe(true)
    expect(allLoaded()).toBe(false)
    api.refreshBroken = false
    await wait(31_000)
    expect(allLoaded()).toBe(true)
  })

  it.each([['ahead', 60 * MINUTE], ['back', -60 * MINUTE]])('ends without a loop when requests are rejected again, with the clock moved %s', async (_, change) => {
    await open(<Other />)
    api.rejectAll = true
    vi.setSystemTime(Date.now() + change)
    await reload()
    await wait(MINUTE)
    expect(loginShown()).toBe(true)
    // loaded, rejected, rejected again
    expect([api.count('list'), api.count('other')]).toEqual([3, 3])
    expect(api.count('refresh')).toBe(2)
  })

  it('is not brought back by a refresh that was in progress when it ended', async () => {
    await open(<Other />)
    api.rejectAll = true
    api.delay = { other: 50 }
    await reload()
    await wait(5)
    // the second rejection of the list (after 55 ms) comes during the refresh started by the other query (50-60 ms)
    api.delay.list = 45
    await wait(MINUTE)
    expect(loginShown()).toBe(true)
    expect([api.count('refresh'), api.count('list'), api.count('other')]).toEqual([3, 3, 2])
  })

  it('ends without a loop when requests are rejected in spite of a refresh', async () => {
    api.rejectAll = true
    await open()
    await wait(MINUTE)
    expect(loginShown()).toBe(true)
    expect(api.calls).toEqual(['refresh', 'list', 'refresh', 'list'])
  })

  it('is refreshed after a rejected save, so the next one works', async () => {
    await open()
    vi.setSystemTime(Date.now() + 60 * MINUTE)
    fireEvent.click(screen.getByText('save'))
    await wait(100)
    expect(shown('error') && shown('JAN')).toBe(true)
    // not repeated on its own
    expect([api.count('save'), api.count('refresh')]).toEqual([1, 2])

    fireEvent.click(screen.getByText('save'))
    await wait(100)
    expect(shown('success')).toBe(true)
  })
})
