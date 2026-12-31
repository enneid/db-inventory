export interface Stack {
  // Cookies belong to a host, not to a port: with another name than `yarn start` (localhost) both can be open in one browser.
  host?: string
  apiPort: number
  webPort: number
  // the scripts refuse a name that does not end with _e2e
  database: string
  // for the built client
  dist: string
  log: string
  // the tests add the data themselves, before each run
  withSeed?: boolean
}

export interface Server {
  name: string
  command: string
  url: string
  env: Record<string, string>
}

// The API with a new database, and the built client. Used by the e2e tests and by `yarn e2e:serve`.
export function servers({ host = "localhost", apiPort, webPort, database, dist, log, withSeed }: Stack): Server[] {
  const webUrl = `http://${host}:${webPort}`
  const prepare = ["e2e_reset", ...(withSeed ? ["e2e_seed"] : [])].map((script) => `pipenv run python run database/${script}`)
  return [
    {
      name: "api",
      command: [...prepare, `pipenv run uvicorn app.api:app --port ${apiPort} --no-access-log`].join(" && "),
      url: `http://${host}:${apiPort}/`,
      env: {
        DB_INVENTORY_DATABASE_NAME: database,
        DB_INVENTORY_ALLOWED_ORIGINS: webUrl,
        // a token holds only the id of the user, so another database must not accept it
        DB_INVENTORY_SECRET_KEY: `secret of ${database}`,
        DB_INVENTORY_LOG_FILE: log,
        // the console shows only errors, the rest is in the file
        DB_INVENTORY_LOG_LEVEL: "ERROR",
      },
    },
    {
      name: "web",
      // Without the lock of Vite: in a container a killed process may stay as a zombie, which Vite takes for a running one.
      // A real conflict is still found by --strictPort.
      // the built client, the same as in production; the config is written after the build, which copies the one of `yarn dev`
      command: `yarn -s vite build --outDir ${dist} --emptyOutDir --logLevel error --bypass-lock && yarn -s update-config && yarn -s vite preview --outDir ${dist} --port ${webPort} --strictPort --bypass-lock`,
      url: webUrl,
      env: { DBINVENTORY_API_HOST: host, DBINVENTORY_API_PORT: String(apiPort), DBINVENTORY_CONFIG_DIR: `${dist}/config` },
    },
  ]
}
