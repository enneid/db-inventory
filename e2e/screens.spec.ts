import { Page } from "@playwright/test"
import { SCREENS } from "./environment"
import { expect, openResource, test, testAdminPage } from "./test"

// Pictures of the main pages to look at, in e2e/.screens. Nothing is compared: the test fails only when a page does not open or does not fit.

const SIZES = {
  wide: { width: 1440, height: 900 },
  narrow: { width: 390, height: 844 },
}

async function openDepartmentEdit(page: Page) {
  await page.goto("/admin/departments")
  await page.getByRole("row").filter({ hasText: /carpentry/i }).getByRole("link", { name: "Edit" }).click()
}

const PAGES: [name: string, open: (page: Page) => Promise<unknown>, ready: string][] = [
  ["resources", (page) => page.goto("/resources"), "CA/SW/CEDAR/2X4"],
  ["resource", (page) => openResource(page, "CA/SW/CEDAR/2X4"), "Change the amount"],
  ["resource-new", (page) => page.goto("/resources/draft"), "Save"],
  ["entries", (page) => page.goto("/entries"), "Total"],
  ["departments", (page) => page.goto("/admin/departments"), "welding"],
  ["department-edit", openDepartmentEdit, "SW · softwood"],
  ["users", (page) => page.goto("/admin/users"), "Total"],
  ["profile", (page) => page.goto("/profile"), "Save"],
]

// a page wider than the screen would scroll sideways; wide tables scroll inside their frame
async function expectToFit(page: Page) {
  const { content, screen } = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }))
  expect(content).toBeLessThanOrEqual(screen)
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport })

    test("login", async ({ page }) => {
      await page.goto("/")
      await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible()
      await expectToFit(page)
      await page.screenshot({ path: `${SCREENS}/${size}-login.png`, fullPage: true })
    })

    for (const [name, open, ready] of PAGES) {
      testAdminPage(name, async ({ adminPage: page }) => {
        await open(page)
        await expect(page.getByText(ready).first()).toBeVisible()
        await expectToFit(page)
        await page.screenshot({ path: `${SCREENS}/${size}-${name}.png`, fullPage: true })
      })
    }
  })
}
