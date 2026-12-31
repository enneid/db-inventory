// The e2e tests have a stack of their own, so they never touch the data, ports and files of `yarn start`.
export const API_PORT = 18000
export const WEB_PORT = 15174

export const API_URL = `http://localhost:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`

export const DATABASE = "dbinventory_e2e"

// generated, ignored by git
export const DIST = "e2e/.dist"
export const RESULTS = "e2e/.results"
export const REPORT = "e2e/.report"
export const SCREENS = "e2e/.screens"
