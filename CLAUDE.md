# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Inventory management per department: FastAPI + SQLAlchemy 2 + PostgreSQL backend (`app/`), and an unfinished React client (`web/`).

## Commands

Run everything from the repository root (the log file path is relative). Python 3.15, managed with pipenv.

```bash
pipenv install --dev
pipenv run python server.py                 # API on :8000, reloads when debug is on

pipenv run pytest                           # needs a running, migrated PostgreSQL
pipenv run pytest tests/test_resources.py::test_push_increases_amount
pipenv run pytest -k guard

pipenv run python run                       # list scripts/
pipenv run python run database/init         # create the database (asks for confirmation)
pipenv run python run database/migrate      # alembic upgrade head
pipenv run python run database/seed         # departments from config/seed.yml + an admin user
pipenv run python run database/new_migration  # empty revision named "change_me"
pipenv run python run database/drop         # irreversible

pipenv run python -i console.py --sandbox   # REPL with db, models and cruds(); rolled back on exit
```

`run` executes `scripts/<name>.py` with the project on `sys.path`. No linter is configured.

Settings come from `config/settings.yml`, overridden by `DB_INVENTORY_*` environment variables. In the devcontainer, PostgreSQL runs outside the container, at `host.docker.internal`.

Alembic autogenerate does not work as is: `migrations/env.py` uses `Base.metadata` without importing `app.models`.

## Backend architecture

Request flow: router → role guard → `*Cruds` object → model.

- **Routers** are produced by `__define_crud_router__` (`app/routes/__define_crud_router__.py`), which builds index/count/create/get/update/delete from a Cruds class and schemes. Use `exclude` to drop actions; add custom endpoints to the returned router. Create and update read JSON bodies and return the record. `PUT /{id}` takes any subset of the fields of the Cruds' `__change_scheme__` and changes only those; it is excluded for entries, the audit log.
- **Guards**: the `roles` map assigns each action a `(Role, source)` pair, where `source` is a dependency returning the department id to check against. Missing actions fall back to `"default"`, then to admin only. `count` uses the `index` guard. Custom endpoints are not covered by the map and need `require_guard(...)` themselves. Roles (`app/roles.py`) form an inheritance chain: each one also admits everyone its parent admits (Admin → Supervisor → DepartmentUser → Base).
- **Cruds** (`app/cruds/base_cruds.py`) are created per request with the session, current user and optional `record_id`; `.record` loads lazily. Customise through hooks such as `prepare_create` and `filter_query`. Caveats: `generic_prepare_update`, used on create, skips falsy values (`prepare_update` does not), and `limit`/`offset` are accepted but never applied, because `prepare_query` does not call `limit_query`.
- **Authentication** (`app/authentication.py`): `get_current_user` reads the access token from the `Authorization` header or the `db_inventory_access_token` cookie. `/auth/login`, `/auth/refresh` and `/auth/logout` manage the cookies for the web client; `/token` returns a bearer token for Swagger and other clients. Tokens carry a `type`, so a refresh token is not accepted as an access token. Cookie flags, lifetimes and allowed CORS origins are in `config/settings.yml` (`auth`). In production set `DB_INVENTORY_SECRET_KEY`, `DB_INVENTORY_COOKIE_SECURE=true` and `DB_INVENTORY_ALLOWED_ORIGINS`.
- **Errors**: raise `AppError` subclasses (`app/errors.py`) with a `status_code`. A missing record is `RecordNotFound` (404), and a unique constraint violation is turned into 409 (`code CA already exists`). `InvalidResourceParam` returns a list in `detail`, so all validation problems are reported together.

### Resource types and params

Each department defines its own resource types in `jsondata["definitions"]` (example: `config/seed.yml`), parsed by `Department.types()` and `Department.params()`:

- `type` is the root parameter. The chosen type's `required` list decides which other parameters the resource has, and their order.
- Types are looked up by `name` ("softwood"), not by `code` ("SW").
- `ResourceSetup` (`app/services/resource_setup.py`) validates the values and builds `code` (`CA/SW/CEDAR/2X4`, unique) and `params` (`TYPE#SOFTWOOD SPECIES#CEDAR WOODSIZE#2X4`). The params format described in the comments of `seed.yml` is outdated.

Stock changes go through `ResourceCruds.make_operation`, which also writes an `Entry`, the audit log. Entries copy the resource code, department code and username, so they stay readable after the referenced rows are deleted.

### Model conventions

- `DictDeepField` (`app/descriptors/`) exposes a key of the JSON `jsondata` column as an attribute. List such fields in the model's `__compute_fields__` so the constructor accepts them.
- `@validates` uppercases codes, names, usernames and roles on write; compare with uppercase values in queries.

## Tests

The `db` fixture runs each test on the configured database inside an outer transaction that is rolled back, so `commit()` in the code under test is safe. `login_as(role, department_id)` returns a client with authentication overridden.

Known bugs are pinned with `xfail(strict=True)`: fixing one makes its test fail until the marker is removed. One of them is the operation routes declared as `/${id}/push` instead of `/{id}/push`; `test_resource_operations` in `tests/test_guards.py` uses the literal `$` and must change with the fix.

## Frontend

Node 24, React 19, Vite 8, Vitest 5, TypeScript 7, React Router 8 (import from `react-router`), Chakra UI 3. Sources are in `web/`; `index.html`, `vite.config.mts` and `tsconfig.json` are in the repository root.

```bash
mkdir -p public/config      # once, before the first dev run
npm run dev                 # regenerates config.json, then starts Vite
npm run build
npm test                    # Vitest in watch mode; `npx vitest run` for a single run
npx tsc --noEmit -p .       # type check; the build does not do it
```

- Tests live in `web/tests/`, mirroring the source tree (`web/tests/services/url-provider.test.ts`), not next to the sources. They run in jsdom with Testing Library; `web/test-setup.ts` loads `reflect-metadata` and the jest-dom matchers. Known bugs are pinned with `it.fails`.
- Vite compiles decorators and their metadata according to `tsconfig.json`.
- Sass stays on 1.x, because Vite 8 does not accept Sass 2.
- Write React components as a pair of functions and do not mix their roles. The `useMyComponent` hook (not exported) holds all the logic: contexts, services, queries, state and handlers. `MyComponent` calls it once and only renders JSX from what it returns. Create the hook only when the component has state, services, queries or handlers; a component that only displays its props does not need one.
- Keep state logic out of templates: no nested ternaries or chains of `&&` in JSX. Move each such choice (loading / error / empty / data, view / edit) to a separate small component with early returns. It does not have to be exported.

  ```tsx
  function useMyComponent(id: Id) {
    // use(...), useService(...), useQuery(...), useState(...), handlers
    return { items, isPending, error }
  }

  export function MyComponent({ id }: { id: Id }) {
    const { items, isPending, error } = useMyComponent(id)
    return (
      <section>
        <h2>Title</h2>
        <MyComponentContent items={items} isPending={isPending} error={error} />
      </section>
    )
  }

  function MyComponentContent({ items, isPending, error }: MyComponentContentProps) {
    if (isPending) return <Spinner />
    if (error) return <ErrorMessage error={error} />
    return <ItemList items={items} />
  }
  ```
- Translations use Lingui. Write UI texts in English inside macros (`<Trans>`, `<Plural>`, `useLingui` from `@lingui/react/macro`), then run `npm run extract` and fill in `web/locales/pl.po`. Commit the `.po` files; Vite compiles them, so there is no `compile` step. `lingui extract` fails if any file in `web/` has a syntax error.
- Never use Lingui macros in a file with a tsyringe class (`@singleton`, `@injectable`, `@scoped`): the macro transform loses the constructor types and injection fails with `TypeInfo not known for "Object"`. Put texts needed by services in a separate file.
- Services are plain classes injected with tsyringe; components get them with `useService(Token)` (`web/registry.ts`). Only `ConfigService.load()` is asynchronous: `ConfigGate` (above `Layout`) calls it and renders its children once the config is loaded, so everything that builds API URLs must be inside it.
- Each route gets its crud from `<CrudScope key="..." crud={DepartmentCruds}>`, which registers it as `CRUD` in a child container; components read it with `useCrud()` (`web/components/crud-scope.tsx`). The `key` must differ between routes. Cruds are `@scoped(Lifecycle.ContainerScoped)`.
- Pages of a resource live in their own folder, one file per crud action, named after it: `index.tsx`, `show.tsx`, `draft.tsx` (new record, uses create), `edit.tsx` (uses update). Each exports one page (`DepartmentShow`) with a route of its own. Parts shared by several actions go to a separate file next to them (`form.tsx`). `routes.tsx` in the same folder defines the nested routes of the resource, with its `CrudScope`, and exports them as an element (`departmentRoutes`), because `<Routes>` accepts only `<Route>` elements, not components. `web/pages/admin/routes.tsx` groups the admin resources, and `App` only places the imported routes. Example: `web/pages/admin/departments/`.
- Lists use `ResourceList` (`web/components/resource-list.tsx`), which loads the records of the current `CrudScope` and handles loading, errors and an empty list. A resource defines only the `header` and `row` components.
- A page puts its own controls into the header of `Layout` with `<HeaderContent>` (`web/components/header-content.tsx`), a portal: they keep the contexts of the page, such as `useCrud()`.
- Login: the API keeps the tokens in cookies, so the client never handles them. `AuthGate` (inside `ConfigGate`, above `Layout`) shows `Login` until `/users/me/` returns a user. On 401 `RequestService` calls `/auth/refresh` once and repeats the request; if that fails too, `web/query-client.ts` ends the session. Use `AuthService` hooks (`useCurrentUser`, `useLogin`, `useLogout`).
- Server data lives in TanStack Query (`useQuery`, `useMutation`); services do not store it. In cruds each action is a pair: a `use*` hook (`useIndex`, `useShow`, `useCreate`...) that wraps `useQuery` or `useMutation` and follows the rules of hooks, and a plain `fetch*` request (`fetchIndex`...) that can be called anywhere. Mutations invalidate all queries of their resource. `RequestService.fetch` throws `RequestError` for non-2xx responses.
- API URLs are not hardcoded: `UrlProvider` builds them from templates in `config/web_config.yml`. `npm run update-config` converts that file to `public/config/config.json`, which the client fetches at startup. The `public/config/` directory is gitignored and must exist first.
- `npm run dev:nginx` runs the client for a shared local nginx, at `http://localhost/db-inventory/`; the locations to paste into it are in `config/nginx/db-inventory.test.conf`. `DBINVENTORY_BASE_PATH` sets the path of the client: build local URLs from `import.meta.env.BASE_URL`, never from `/`.
- Production: `config/nginx/db-inventory.conf` serves the client and proxies `/api/` to uvicorn. Build the client with `DBINVENTORY_ORIGIN_FROM_BASE=true DBINVENTORY_API_BASE_PATH=/api/ npm run update-config` before `npm run build` (`npm run dev` overwrites the generated config).
