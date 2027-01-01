# db-inventory

Inventory of materials and tools for the departments of a company: who has what, how much is left, and who took it.

> **This is a training project.** It exists for learning Python and React, and for practising work with coding agents.
> It is not meant for production use, and in some places it does by hand what a library would do, because writing it was the point.

## What it does

- **Departments define their own resources.** Carpentry has wood with a species and size, tailoring has fabric with a material and color. The form and the validation come from these definitions, not from the code. An admin edits them in the browser, on the page of the department.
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

You need Python 3.15 with [pipenv](https://pipenv.pypa.io), Node 24 with Yarn 1, and a running PostgreSQL (developed on version 12). `psycopg2` is built during the installation, so it needs the PostgreSQL headers (`libpq-dev` on Debian and Ubuntu).

**1. Configure the database.** The defaults are in `config/settings.yml`. Override them with environment variables or a `.env` file, which pipenv loads:

```bash
DB_INVENTORY_DATABASE_HOST=127.0.0.1
DB_INVENTORY_DATABASE_USER=postgres
DB_INVENTORY_DATABASE_PASSWORD=...
```

Before PostgreSQL 13 the user has to be a superuser, because a migration creates the `pg_trgm` extension.

**2. Set up, only once.** This installs the dependencies, creates the database and fills it with example departments, resources and an admin. It asks before it creates the database, and an existing one is left as it is:

```bash
yarn setup
```

**3. Start** the API at http://localhost:8000 (Swagger is at `/docs`) and the client at http://localhost:15173. Ctrl+C stops both:

```bash
yarn start
```

Log in as `admin` with the password `admin`. Change it under "Change password" if anybody else can reach the application.

The same in separate steps:

```bash
pipenv run python run database/init      # creates the database
pipenv run python run database/migrate   # also after pulling new migrations: yarn start does not run them
pipenv run python run database/seed
pipenv run python server.py              # only the API
yarn dev                                 # only the client
```

## Tests

```bash
yarn test_api               # needs the migrated database; each test is rolled back
yarn vitest run
yarn tsc --noEmit -p .      # types; the build does not check them
yarn e2e                    # Playwright, on a separate database, API and client that it starts itself
yarn e2e:ui                 # the same step by step, at http://localhost:15180
yarn e2e:serve              # the application with its own database, new at each start, to click in; http://127.0.0.1:15175
```

Before the first `yarn e2e` install the browser: `yarn playwright install --with-deps chromium`.

## Where to look

```
app/          API: routes → role guards → cruds → models
config/       settings, API addresses for the client, example data (seed.yml)
migrations/   Alembic
scripts/      run with `python run <name>`
tests/        tests of the API; fixtures/ is shared with the client
e2e/          Playwright tests of the whole application
web/          React client: pages, components, services
```

Parts that were the most interesting to write:

| Topic | Where |
|---|---|
| CRUD endpoints generated from one definition | `app/routes/__define_crud_router__.py` |
| Roles and guards, on both sides | `app/roles.py`, `web/libs/roles.ts`, `web/components/guard.tsx` |
| Resource types defined by data, not code | `config/seed.yml`, `app/services/resource_setup.py` |
| Editing these definitions: nested forms in tabs | `web/pages/admin/departments/definitions/`, `web/services/definitions-validator.ts`, `app/services/definitions_validator.py` |
| Fuzzy search in PostgreSQL | `app/libs/fuzzy_search.py` |
| Login with cookies and refreshing the session | `app/authentication.py`, `web/services/auth-service.ts` |
| A small form library | `web/components/form/` |
| Dependency injection in React | `web/registry.ts`, `web/components/crud-scope.tsx` |

The API and the client have some rules in common (roles, validation of resources and of their definitions). They are written twice, in Python and TypeScript, and both test suites run the same cases from `tests/fixtures/`, so a change on only one side fails.

## Working with agents

The project started in 2022, and after a break it became a place to practise working with [Claude Code](https://claude.com/claude-code). Much of the newer code was written this way: the author sets the direction, asks for a plan, reviews the result and corrects it.

[`CLAUDE.md`](CLAUDE.md) holds what the agent has to know: commands, architecture, conventions and known traps. It is updated together with the code, and it is also the most detailed documentation for people.

## License

[MIT](LICENSE)
