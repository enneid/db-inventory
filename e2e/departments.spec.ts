import { Page } from "@playwright/test"
import { API_URL } from "./environment"
import { expect, testAdminPage } from "./test"

// The code and the name are also in the types, so the inputs are taken by the name of the element.
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`)

async function savedDefinitions(page: Page, code: string) {
  const departments: { id: number, code: string }[] = await (await page.request.get(`${API_URL}/departments/?limit=-1`)).json()
  const { id } = departments.find((department) => department.code === code)!
  return (await page.request.get(`${API_URL}/departments/${id}/definitions`)).json()
}

testAdminPage("an admin defines resource types in a new department and changes them", async ({ adminPage: page }) => {
  await page.goto("/admin/departments/draft")
  await field(page, "code").fill("PL")
  await field(page, "name").fill("plumbing")

  await page.getByRole("tab", { name: "Parameters" }).click()
  await page.getByRole("button", { name: "Add parameter" }).click()
  await field(page, "definitions.parameters.0.name").fill("diameter")
  await page.getByRole("textbox", { name: "Values", exact: true }).fill("dn15")
  await page.keyboard.press("Enter")

  await page.getByRole("tab", { name: "Resource types" }).click()
  await page.getByRole("button", { name: "Add type" }).click()
  await field(page, "definitions.types.0.code").fill("pi")
  await field(page, "definitions.types.0.name").fill("pipe")
  await page.getByRole("button", { name: "Add parameter" }).click()
  await field(page, "definitions.types.0.required.0").selectOption("diameter")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("heading", { name: "PLUMBING" })).toBeVisible()
  expect(await savedDefinitions(page, "PL")).toMatchObject({
    types: [{ code: "PI", name: "pipe", required: ["diameter"] }], parameters: { diameter: { values: ["DN15"] } },
  })

  // an error in the other tab opens it
  await page.getByRole("link", { name: "Edit" }).click()
  await field(page, "definitions.parameters.0.name").waitFor({ state: "attached" })
  await page.getByRole("tab", { name: "Parameters" }).click()
  await field(page, "definitions.parameters.0.name").fill("")
  await page.getByRole("tab", { name: "Resource types" }).click()
  await page.getByRole("button", { name: "Save" }).click()
  await expect(field(page, "definitions.parameters.0.name")).toBeFocused()

  // and the bar with the buttons does not cover a wrong input at the end of the page
  await field(page, "definitions.parameters.0.name").fill("diameter")
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Add parameter" }).last().click()
  await page.evaluate(() => window.scrollTo(0, 0))
  for (let i = 1; i < 3; i++) await field(page, `definitions.parameters.${i}.name`).fill(`extra${i}`)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole("button", { name: "Save" }).click()
  const last = field(page, "definitions.parameters.3.name")
  await expect(last).toBeFocused()
  const [input, bar] = await Promise.all([last.boundingBox(), page.locator('[data-role="form-buttons"]').boundingBox()])
  expect(input!.y + input!.height).toBeLessThanOrEqual(bar!.y)
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Remove parameter" }).last().click()

  // the type keeps the parameter under its new name
  await field(page, "definitions.parameters.0.name").fill("size")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("heading", { name: "PLUMBING" })).toBeVisible()
  expect(await savedDefinitions(page, "PL")).toMatchObject({ types: [{ required: ["size"] }], parameters: { size: { values: ["DN15"] } } })

  // and a resource can be made of it
  await page.goto("/resources/draft")
  await field(page, "department_id").selectOption({ label: "PL – PLUMBING" })
  await field(page, "params.type").selectOption("pipe")
  await expect(field(page, "params.size")).toBeVisible()
})
