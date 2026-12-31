import { expect, openResource, resourceRow, testUserPage } from "./test"

testUserPage("a user sees only their department and no pages of admins", async ({ userPage: page }) => {
  await openResource(page, "CA/HW/BEECH/3X2")
  await expect(page.getByRole("button", { name: "Take" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Set" })).toBeHidden()
  await expect(page.getByRole("link", { name: "Edit" })).toBeHidden()

  await page.getByRole("link", { name: "Resources" }).click()
  await expect(resourceRow(page, "CA/HW/BEECH/3X2")).toBeVisible()
  await expect(resourceRow(page, "WE/")).toHaveCount(0)

  await expect(page.getByRole("link", { name: "Users" })).toBeHidden()
  await page.goto("/admin/users")
  await expect(page.getByText("You do not have access to this page")).toBeVisible()
})
