/// <reference types="node" />
// `yarn e2e:serve`: the application to click in by hand or by an agent (Playwright MCP), with the data from the seed.
// It has its own ports and database, so it can run next to `yarn start` and `yarn e2e`. Run by Node itself, without Playwright.
import { connect } from "node:net"
import concurrently from "concurrently"
import { servers } from "./servers.mts"

function isBusy(url: string): Promise<boolean> {
  const { hostname, port } = new URL(url)
  return new Promise((resolve) => {
    const socket = connect(Number(port), hostname)
    socket.once("connect", () => { socket.destroy(); resolve(true) })
    socket.once("error", () => resolve(false))
  })
}

const stack = servers({
  host: "127.0.0.1",
  apiPort: 18001,
  webPort: 15175,
  database: "dbinventory_mcp_e2e",
  dist: "e2e/.dist-mcp",
  log: "logs/e2e-mcp.log",
  withSeed: true,
})

// before anything starts: the first command drops the database, also the one of an application that is running
for (const { url } of stack) {
  if (await isBusy(url)) {
    console.error(`${url} is already in use, probably by another yarn e2e:serve. Nothing changed.`)
    process.exit(1)
  }
}

console.log(`The application will be at ${stack.find(({ name }) => name === "web").url} (admin / admin)`)
const commands = stack.map(({ name, command, env }) => ({ name, command, env }))
concurrently(commands, { killOthersOn: ["failure", "success"], prefixColors: ["blue", "magenta"] }).result
  .catch(() => { process.exitCode = 1 })
