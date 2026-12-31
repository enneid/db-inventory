/// <reference types="node" />
import { execFileSync } from "node:child_process"
import { expect, Page, test as base } from "@playwright/test"
import { API_URL, DATABASE } from "./environment"

export { expect }

interface Credentials {
  username: string
  password: string
}

// created by the seed
export const ADMIN: Credentials = { username: "admin", password: "admin" }

// The browser and page.request share the cookies, so this logs in the page without the form.
export async function logIn(page: Page, credentials: Credentials) {
  const response = await page.request.post(`${API_URL}/auth/login`, { data: credentials })
  expect(response.ok()).toBe(true)
}

export const resourceRow = (page: Page, code: string) => page.getByRole("row").filter({ hasText: code })

export async function openResource(page: Page, code: string) {
  await page.goto("/resources")
  await page.getByRole("link", { name: code }).click()
  await expect(page.getByRole("heading", { name: code })).toBeVisible()
}

// Nobody is logged in. Each run starts with the data from the seed: in the UI mode the servers and the database
// stay between the runs, but every run has a new worker (and so has the rest of a run after a failed test).
export const test = base.extend<{}, { seed: void }>({
  seed: [async ({}, use) => {
    execFileSync("pipenv", ["run", "python", "run", "database/e2e_seed"], {
      env: { ...process.env, DB_INVENTORY_DATABASE_NAME: DATABASE, DB_INVENTORY_LOG_FILE: "" },
      stdio: "pipe",
    })
    await use()
  }, { scope: "worker", auto: true }],
})

// The ones below prepare more before each test, and give it in the arguments of the test.

// adminPage: a page with the admin logged in
export const testAdminPage = test.extend<{ adminPage: Page }>({
  adminPage: async ({ page }, use) => {
    await logIn(page, ADMIN)
    await use(page)
  },
})

// user: a new user of the department CA with the role USER, not logged in
export const testUser = test.extend<{ user: Credentials }>({
  user: async ({ playwright }, use, { testId, retry }) => {
    const admin = await playwright.request.newContext({ baseURL: API_URL })
    await admin.post("/auth/login", { data: ADMIN })
    const departments: { id: number, code: string }[] = await (await admin.get("/departments/")).json()
    const credentials = { username: `user-${testId.slice(-12)}-${retry}`, password: "user-password" }
    const department_id = departments.find(({ code }) => code === "CA")!.id
    const response = await admin.post("/users/", { data: { ...credentials, role: "USER", department_id, jsondata: {} } })
    expect(response.ok(), await response.text()).toBe(true)
    await admin.dispose()
    await use(credentials)
  },
})

// userPage: a page with the user from testUser logged in
export const testUserPage = testUser.extend<{ userPage: Page }>({
  userPage: async ({ page, user }, use) => {
    await logIn(page, user)
    await use(page)
  },
})
