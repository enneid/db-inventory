# db-inventory

Inventory of materials and tools for the departments of a company: who has what, how much is left, and who took it.

> **This is a training project.** It exists for learning Python and React, and for practising work with coding agents.
> It is not meant for production use, and in some places it does by hand what a library would do, because writing it was the point.

## What it does

- **Departments define their own resources.** Carpentry has wood with a species and size, tailoring has fabric with a material and color. The form and the validation come from these definitions, not from the code.
- **Stock operations:** add, take and set the amount. Each one is written to the history, with the user and an optional comment.
- **Resource status:** only an active resource changes its amount, only an obsolete one can be deleted, a locked one allows neither.
- **Three roles:** admins see everything, supervisors manage their department, users add and take resources and see their own history.
- **Lists** with pages, filters kept in the address, and a search that forgives typos (`ceder` finds CEDAR).
- **Two languages:** English and Polish, chosen by the browser.

## Stack

| | |
|---|---|
| **API** | Python 3.15, FastAPI, SQLAlchemy 2, Pydantic 2, Alembic, PostgreSQL |
| **Client** | React 19, TypeScript, Vite, React Router, TanStack Query, Chakra UI, Lingui, tsyringe |
| **Tests** | pytest, Vitest, Testing Library |

## Getting started

You need Python 3.15 with [pipenv](https://pipenv.pypa.io), Node 24, and a running PostgreSQL (developed on version 12). `psycopg2` is built during the installation, so it needs the PostgreSQL headers (`libpq-dev` on Debian and Ubuntu).

**1. Configure the database.** The defaults are in `config/settings.yml`. Override them with environment variables or a `.env` file, which pipenv loads:

```bash
DB_INVENTORY_DATABASE_HOST=127.0.0.1
DB_INVENTORY_DATABASE_USER=postgres
DB_INVENTORY_DATABASE_PASSWORD=...
```

Before PostgreSQL 13 the user has to be a superuser, because a migration creates the `pg_trgm` extension.

**2. Start the API** at http://localhost:8000 (Swagger is at `/docs`):

```bash
pipenv install --dev
pipenv run python run database/init      # creates the database
pipenv run python run database/migrate
pipenv run python run database/seed      # example departments, resources and an admin
pipenv run python server.py
```

**3. Start the client** at http://localhost:15173, in another terminal:

```bash
npm install
mkdir -p public/config
npm run dev
```

Log in as `admin` with the password `admin`. Change it under "Change password" if anybody else can reach the application.

## Tests

```bash
pipenv run pytest           # needs the migrated database; each test is rolled back
npx vitest run
npx tsc --noEmit -p .       # types; the build does not check them
```

## Where to look

```
app/          API: routes → role guards → cruds → models
config/       settings, API addresses for the client, example data (seed.yml)
migrations/   Alembic
scripts/      run with `python run <name>`
tests/        tests of the API; fixtures/ is shared with the client
web/          React client: pages, components, services
```

Parts that were the most interesting to write:

| Topic | Where |
|---|---|
| CRUD endpoints generated from one definition | `app/routes/__define_crud_router__.py` |
| Roles and guards, on both sides | `app/roles.py`, `web/libs/roles.ts`, `web/components/guard.tsx` |
| Resource types defined by data, not code | `config/seed.yml`, `app/services/resource_setup.py` |
| Fuzzy search in PostgreSQL | `app/libs/fuzzy_search.py` |
| Login with cookies and refreshing the session | `app/authentication.py`, `web/services/auth-service.ts` |
| A small form library | `web/components/form/` |
| Dependency injection in React | `web/registry.ts`, `web/components/crud-scope.tsx` |

The API and the client have some rules in common (roles, validation of resources). They are written twice, in Python and TypeScript, and both test suites run the same cases from `tests/fixtures/`, so a change on only one side fails.

## Working with agents

The project started in 2022, and after a break it became a place to practise working with [Claude Code](https://claude.com/claude-code). Much of the newer code was written this way: the author sets the direction, asks for a plan, reviews the result and corrects it.

[`CLAUDE.md`](CLAUDE.md) holds what the agent has to know: commands, architecture, conventions and known traps. It is updated together with the code, and it is also the most detailed documentation for people.

## License

[MIT](LICENSE)
