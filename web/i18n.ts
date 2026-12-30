import { i18n } from "@lingui/core";
import { messages as en } from "./locales/en.po";
import { messages as pl } from "./locales/pl.po";

const locale = navigator.language.toLowerCase().startsWith("pl") ? "pl" : "en"

i18n.load({ en, pl })
i18n.activate(locale)
document.documentElement.lang = locale

export { i18n }
