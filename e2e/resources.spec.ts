import { expect, openResource, resourceRow, testAdminPage, testUserPage } from "./test"

// each test changes a different resource, because they share the database

testAdminPage("finds a resource in spite of a typo, and the back button keeps the filter", async ({ adminPage: page }) => {
  await page.goto("/resources")
  await expect(resourceRow(page, "WE/GS")).toBeVisible()

  const search = page.getByPlaceholder("Code or parameters")
  await search.fill("ceder")
  await expect(resourceRow(page, "WE/GS")).toBeHidden()
  await expect(page).toHaveURL(/search=ceder/)

  await page.getByRole("link", { name: "CA/SW/CEDAR/2X4" }).click()
  await expect(page.getByRole("heading", { name: "CA/SW/CEDAR/2X4" })).toBeVisible()
  await page.goBack()
  await expect(search).toHaveValue("ceder")
  await expect(resourceRow(page, "CA/SW/CEDAR/2X4")).toBeVisible()
  await expect(resourceRow(page, "WE/GS")).toBeHidden()
})

testUserPage("taking items changes the amount and is in the history", async ({ userPage: page, user }) => {
  // the seed gives 15
  await openResource(page, "CA/GL")
  await page.getByLabel("Amount").fill("4")
  await page.getByLabel("Comment").fill("for the table")
  await page.getByRole("button", { name: "Take" }).click()

  await expect(resourceRow(page, "for the table")).toContainText("Taken")
  await expect(page.locator("dl").getByText("11", { exact: true })).toBeVisible()

  await page.getByLabel("Amount").fill("100")
  await page.getByRole("button", { name: "Take" }).click()
  await expect(page.getByText("There is not enough of this resource")).toBeVisible()

  await page.getByRole("link", { name: "History" }).click()
  await expect(page.getByRole("heading", { name: "My history" })).toBeVisible()
  await expect(resourceRow(page, "for the table")).toContainText("CA/GL")
})

testAdminPage("an obsolete resource can be deleted", async ({ adminPage: page }) => {
  const code = "TA/NE/JEANS/90"
  await openResource(page, code)
  await expect(page.getByRole("button", { name: "Delete" })).toBeHidden()

  await page.getByRole("link", { name: "Edit" }).click()
  await page.getByLabel("Status").selectOption({ label: "Obsolete" })
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("Only an active resource can be added and taken")).toBeVisible()

  await page.getByRole("button", { name: "Delete" }).click()
  await page.getByRole("button", { name: "Yes, delete" }).click()
  await expect(page.getByRole("heading", { name: "Resources" })).toBeVisible()
  await expect(resourceRow(page, "TA/ZI")).toBeVisible()
  await expect(resourceRow(page, code)).toBeHidden()
})
