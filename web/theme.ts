import { createSystem, defaultConfig, defineConfig, defineRecipe } from "@chakra-ui/react";

// The look of the whole application. Only the differences from the default theme of Chakra;
// what is needed in one place stays in the props of the component.
const config = defineConfig({
  globalCss: {
    // the application has no dark mode, so the browser must not darken its own controls either
    html: { colorScheme: "light" },
    body: { bg: "bg", color: "fg" },
  },
  theme: {
    semanticTokens: {
      colors: {
        border: { DEFAULT: { value: "{colors.gray.300}" } },
      },
    },
    recipes: {
      input: defineRecipe({ variants: { variant: { outline: { bg: "white" } } } }),
    },
    slotRecipes: {
      nativeSelect: { slots: [], variants: { variant: { outline: { field: { bg: "white" } } } } },
      // inputs as wide as a whole page are hard to read
      field: { slots: [], base: { root: { maxW: "30rem" } } },
      table: { slots: [], variants: { variant: { line: { columnHeader: { color: "fg.muted" } } } } },
    },
  },
})

export const system = createSystem(defaultConfig, config)
