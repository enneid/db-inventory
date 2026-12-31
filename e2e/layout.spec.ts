import { expect, testAdminPage } from "./test"

testAdminPage("the start page opens the resources", async ({ adminPage: page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/resources$/)
  await expect(page).toHaveTitle("Inventory")
  await expect(page.getByRole("button", { name: "Menu" })).toBeHidden()
})

testAdminPage("a change of the width moves the menu and the controls, and keeps an unsaved form", async ({ adminPage: page }) => {
  const menuButton = page.getByRole("button", { name: "Menu" })
  const narrow = { width: 390, height: 844 }
  const wide = { width: 1440, height: 900 }

  await page.goto("/resources/draft")
  await page.getByLabel("Description").fill("not saved yet")
  await page.setViewportSize(narrow)
  await expect(menuButton).toBeVisible()
  await expect(page.getByRole("complementary")).toHaveCount(0)
  await expect(page.getByLabel("Description")).toHaveValue("not saved yet")
  await page.setViewportSize(wide)
  await expect(menuButton).toHaveCount(0)
  await expect(page.getByRole("complementary").getByRole("link", { name: "Users" })).toBeVisible()
  await expect(page.getByLabel("Description")).toHaveValue("not saved yet")

  // the filters go to the header of the other width with their values
  await page.goto("/resources?search=cedar")
  const search = page.getByRole("banner").getByRole("textbox")
  await expect(search).toHaveValue("cedar")
  await page.setViewportSize(narrow)
  await expect(menuButton).toBeVisible()
  await expect(search).toHaveValue("cedar")
})

testAdminPage("the user menu opens the change of the password", async ({ adminPage: page }) => {
  await page.goto("/resources")
  await page.getByRole("button", { name: "ADMIN" }).click()
  await expect(page.getByRole("menuitem", { name: "Log out" })).toBeVisible()
  await page.screenshot({ path: "e2e/.screens/wide-user-menu.png", animations: "disabled" })
  await page.getByRole("menuitem", { name: "Change password" }).click()
  await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible()
  await expect(page.getByRole("menu")).toBeHidden()
})

testAdminPage.describe("on a phone", () => {
  testAdminPage.use({ viewport: { width: 390, height: 844 } })

  testAdminPage("the user menu fits on the screen and works from the keyboard", async ({ adminPage: page }) => {
    await page.goto("/resources")
    await page.getByRole("button", { name: "ADMIN" }).press("Enter")
    await expect(page.getByRole("menuitem", { name: "Log out" })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: "e2e/.screens/narrow-user-menu.png", animations: "disabled" })
    await page.keyboard.press("Enter")
    await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible()
  })

  testAdminPage("the menu is behind a button and closes after choosing a page", async ({ adminPage: page }) => {
    await page.goto("/resources")
    await expect(page.getByRole("link", { name: "Users" })).toBeHidden()

    await page.getByRole("button", { name: "Menu" }).click()
    await expect(page.getByRole("dialog").getByRole("link", { name: "Users" })).toBeVisible()
    await page.screenshot({ path: "e2e/.screens/narrow-menu.png", animations: "disabled" })
    await page.getByRole("dialog").getByRole("link", { name: "Users" }).click()

    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible()
    await expect(page.getByRole("dialog")).toBeHidden()
  })
})
