import { ADMIN, expect, test, testAdminPage } from "./test"

test("logs in with the form and out", async ({ page }) => {
  await page.goto("/")
  await page.getByLabel("Username").fill(ADMIN.username)
  await page.getByLabel("Password").fill("wrong")
  await page.getByRole("button", { name: "Log in" }).click()
  await expect(page.getByText("Incorrect username or password")).toBeVisible()

  await page.getByLabel("Password").fill(ADMIN.password)
  await page.getByRole("button", { name: "Log in" }).click()
  await expect(page.getByText("ADMIN", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "ADMIN" }).click()
  await page.getByRole("menuitem", { name: "Log out" }).click()
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible()
  await page.reload()
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible()
})

testAdminPage("stays logged in after a refresh of the page with an expired access token", async ({ adminPage: page, context }) => {
  await page.goto("/resources")
  await expect(page.getByRole("heading", { name: "Resources" })).toBeVisible()

  // the browser deletes the cookie when the token expires
  await context.clearCookies({ name: "db_inventory_access_token" })
  await page.reload()
  await expect(page.getByRole("link", { name: "CA/SW/CEDAR/2X4" })).toBeVisible()
})
