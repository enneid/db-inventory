# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Inventory management per department: FastAPI + SQLAlchemy 2 + PostgreSQL backend (`app/`), and an unfinished React client (`web/`).

## Commands

Run everything from the repository root (the log file path is relative). Python 3.15, managed with pipenv.

```bash
yarn setup                                  # once: dependencies, public/config, a new database with the seed
yarn start                                  # API and client together; does not run migrations
pipenv install --dev
pipenv run python server.py                 # API on :8000, reloads when debug is on

yarn test_api                               # pytest; needs a running, migrated PostgreSQL; takes its arguments: yarn test_api -k guard
pipenv run pytest tests/test_resources.py::test_push_increases_amount
pipenv run pytest -k guard

pipenv run python run                       # list scripts/
pipenv run python run database/init         # create the database (asks for confirmation)
pipenv run python run database/migrate      # alembic upgrade head
pipenv run python run database/seed         # departments and resources from config/seed.yml + an admin user
pipenv run python run database/new_migration  # empty revision named "change_me"
pipenv run python run database/setup        # init + migrate + seed; leaves an existing database as it is
pipenv run python run database/drop         # irreversible

pipenv run python -i console.py --sandbox   # REPL with db, models and cruds(); rolled back on exit
```

`run` executes `scripts/<name>.py` with the project on `sys.path`. No linter is configured.

Settings come from `config/settings.yml`, overridden by `DB_INVENTORY_*` environment variables. In the devcontainer, PostgreSQL runs outside the container, at `host.docker.internal`.

Alembic autogenerate does not work as is: `migrations/env.py` uses `Base.metadata` without importing `app.models`.

## Backend architecture

Request flow: router → role guard → `*Cruds` object → model.

- **Routers** are produced by `__define_crud_router__` (`app/routes/__define_crud_router__.py`), which builds index/count/create/get/update/delete from a Cruds class and schemes. Use `exclude` to drop actions; add custom endpoints to the returned router. Create and update read JSON bodies and return the record. `PUT /{id}` takes any subset of the fields of the Cruds' `__change_scheme__` and changes only those; it is excluded for entries, the audit log.
- **Guards**: the `roles` map assigns each action a `(Role, source)` pair, where `source` is a dependency returning the department id to check against. Missing actions fall back to `"default"`, then to admin only. `count` uses the `index` guard. An optional third element, `owner`, returns a user id: that user is let in without the role (`entry_router.py`). Custom endpoints are not covered by the map and need `require_guard(...)` themselves. Roles (`app/roles.py`) form an inheritance chain: each one also admits everyone its parent admits (Admin → Supervisor → DepartmentUser → Base).
- **Cruds** (`app/cruds/base_cruds.py`) are created per request with the session, current user and optional `record_id`; `.record` loads lazily. Customise through hooks such as `prepare_create` and `filter_query`. Lists are paged: `limit` (100 by default, -1 for all) and `offset`; `/count` gives the number of records on all pages, with the same filters. An `order_query` has to give a unique order, or records repeat on the next page. `fuzzy_score` (`app/libs/fuzzy_search.py`, needs the `pg_trgm` extension) is for text filters: see `search` in `ResourceCruds`. Caveat: `generic_prepare_update`, used on create, skips falsy values (`prepare_update` does not).
- **Authentication** (`app/authentication.py`): `get_current_user` reads the access token from the `Authorization` header or the `db_inventory_access_token` cookie. `/auth/login`, `/auth/refresh` and `/auth/logout` manage the cookies for the web client; `/token` returns a bearer token for Swagger and other clients. `PUT /users/{id}/change_password`: users change their own password and must give the old one (admins too); an admin sets the password of any other user without it. `UserCruds` does not let users delete their own account or change their own role, so an admin always remains. Tokens carry a `type`, so a refresh token is not accepted as an access token. Cookie flags, lifetimes and allowed CORS origins are in `config/settings.yml` (`auth`). In production set `DB_INVENTORY_SECRET_KEY`, `DB_INVENTORY_COOKIE_SECURE=true` and `DB_INVENTORY_ALLOWED_ORIGINS`.
- **Errors**: raise `AppError` subclasses (`app/errors.py`) with a `status_code`. A missing record is `RecordNotFound` (404), and a unique constraint violation is turned into 409 (`code CA already exists`). `InvalidResourceParam` returns a list of `{param, rule}` codes in `detail` (`ResourceRule` in `app/schemes/resource_problem.py`), so all validation problems are reported together and the client translates them.

- **Logging** (`app/setup/logging.py`, `logger` in `config/settings.yml`): every change and login is one line (`ADMIN(1) update User 45 LUKI: role`), in the console and in `logs/log.log`, which is rotated. `BaseCruds` logs create, update and delete; a Cruds method that changes data without them has to call `self.log_action(...)`. Give names of the changed fields, never their values. `RequestLogMiddleware` (`app/libs/request_log.py`) adds a line for every request with its time (`403 PUT /resources/20/set 8 ms: permission denied`): successful changes and 401 at INFO, other 4xx at WARNING, 500 at ERROR with the traceback, and requests over `slow_request_ms` at least at WARNING. An error handler gives the reason with `set_reject_reason`; never put the query, body or values from a 422 there. The access log of uvicorn is off in `server.py`. Successful reads and SQL are at DEBUG: `DB_INVENTORY_LOG_LEVEL=DEBUG` shows them in the console, `filelevel` is the level of the file. `hide_parameters` (true by default) hides the values in queries and database errors. Password hashes are masked with any setting, and rows of the results are never logged. `DB_INVENTORY_LOG_FILE=` (empty) turns the file off, as `tests/conftest.py` does: two processes must not rotate one file.

### Resource types and params

Each department defines its own resource types in `jsondata["definitions"]` (example: `config/seed.yml`), parsed by `Department.types()` and `Department.params()`:

- `type` is the root parameter. The chosen type's `required` list decides which other parameters the resource has, and their order.
- `GET /departments/{id}/definitions` returns the parsed types and parameters. Supervisors can read it for their own department; the other department endpoints are for admins only.
- Types are looked up by `name` ("softwood"), not by `code` ("SW").
- The same validation rules are in `ResourceSetup` (API) and `ResourceValidator` (`web/services/resource-validator.ts`). Change them together. Both run the cases from `tests/fixtures/resource_validation.json`: add new cases there, not in the test files.
- `ResourceSetup` (`app/services/resource_setup.py`) validates the values and builds `code` (`CA/SW/CEDAR/2X4`, unique) and `params` (`TYPE#SOFTWOOD SPECIES#CEDAR WOODSIZE#2X4`). The params format described in the comments of `seed.yml` is outdated.

Stock changes go through `ResourceCruds.make_operation`, which also writes an `Entry`, the audit log. The endpoints are `PUT /resources/{id}/push`, `/pop` and `/set` with a JSON body (`amount`, not negative, and an optional `message`). Department users can push and pop, but only supervisors and admins can set. Only an `ACTIVE` resource changes its amount (423 otherwise), and only an `OBSOLETE` one can be deleted (409); `LOCKED` allows neither. `PUT /resources/{id}` changes only `description` and `status`. Changes of the status and deleting are entries too. The row is locked during the change, and taking more than is left is `NotEnoughResource` (409). Entries copy the resource code, department code and username, so they stay readable after the referenced rows are deleted.

### Model conventions

- `DictDeepField` (`app/descriptors/`) exposes a key of the JSON `jsondata` column as an attribute. List such fields in the model's `__compute_fields__` so the constructor accepts them.
- `@validates` uppercases codes, names, usernames and roles on write; compare with uppercase values in queries.

## Tests

The `db` fixture runs each test on the configured database inside an outer transaction that is rolled back, so `commit()` in the code under test is safe. `login_as(role, department_id)` returns a client with authentication overridden.

Known bugs are pinned with `xfail(strict=True)`: fixing one makes its test fail until the marker is removed.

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
- Pages of a resource live in their own folder, one file per crud action, named after it: `index-page.tsx` (the list), `show-page.tsx`, `draft-page.tsx` (new record, uses create), `edit-page.tsx` (uses update). Each exports one page (`DepartmentShowPage`) with a route of its own. Parts shared by several actions go to a separate file next to them (`form.tsx`). `routes.tsx` in the same folder defines the nested routes of the resource, with its `CrudScope`, and exports them as an element (`departmentRoutes`), because `<Routes>` accepts only `<Route>` elements, not components. `web/pages/admin/routes.tsx` groups the admin resources, and `App` only places the imported routes. The folder is a module: `index.ts` exports what the rest of the client may use (the routes and the guards), and nothing outside imports its other files. Files inside import each other directly, never through `index.ts`. Example: `web/pages/admin/departments/`.
- Access works like in the API: `web/libs/roles.ts` has the same roles as `app/roles.py`, and a check is a role with a `source` of the department. `<Route element={<Guard role={isAdmin} />}>` (`web/components/guard.tsx`) guards the routes inside; a component of its own in place of `Route` would not work, because `<Routes>` rejects it. `useCan(source)` checks single actions on a page (`can(resourceGuards.set)`), with the department of the loaded record. This only decides what is shown, the API still checks everything. Both sides run `tests/fixtures/role_access.json`: change roles and guards in both places and there. Each module has a map of its actions in `guards.ts` (`userGuards.update`), used by its routes, its pages and the menu.
- Lists use `ResourceList` (`web/components/resource-list.tsx`), which loads the records of the current `CrudScope` and handles loading, errors and an empty list. A resource defines only the `header` and `row` components, and optional `params`, the filters that the user can not change, and `filters`, inputs from `app-components/form` named like the filters of the API. The filters can also be in the header, in `<HeaderContent><ListFilters>` with `compact` inputs, because the list reads them from the address (`web/pages/resources/index-page.tsx`). The page and filters are in the address (`useListParams` in `web/libs/use-list-params.ts`), so there can be one such list on a page. For options of a select use `useIndex({ limit: -1 })`.
- `web/pages/resources/`: `edit-page.tsx` changes only the description and status, and `operation-form.tsx` on the show page changes the amount. `resourceGuards` in `guards.ts` must match the guards in `resource_router.py`. `form.tsx` builds its fields from the department's definitions and checks them with `ResourceValidator` in `validate` of `Form`, and shows the problems from the API (`{param, rule}`) under the fields.
- History (`web/pages/entries/`): `<EntryHistory>` on a show page lists the entries of its record. `useEntryScope` adds the filter the API requires: admins read all entries, supervisors the ones of their department, others only their own.
- Forms: `<Form onSubmit={(values) => ...}>` (`app-components/form`) builds the object from the inputs inside, both the ones from `web/components/form/` and plain ones. A name with dots makes a nested object (`params.species`). The type of `values` is only declared, so the names of the inputs have to match it. Example: `web/pages/resources/form.tsx`. Optional `transform` changes the whole object, and `validate` returns errors by the names of the inputs. `web/libs/form-serializer.ts` (`readForm` with a typed map) is kept, but no form uses it. Never use `form.get()`.
- Fields of a form use the components from the module `web/components/form/`. Import them only from `app-components/form` (`index.ts`); its files starting with `_` are internal. Components: `FormText`, `FormSelect`, `FormNumber`, `FormCheckbox`, or `FormField` around any other input. They show the label, help and validation error. Optional `validate` stops the form from being sent; optional `transform` changes the value given to `validate` and `onChange` and what `Form` reads (not `readForm`). `error` is a `MessageDescriptor` (`msg` macro), translated inside; a page maps its error codes to such texts (`web/pages/resources/rule-texts.ts`).
- Own inputs for forms: a few inputs that give one value go into `FormGroup` (`transform`, `validate`; the names inside are relative to the group). A control without an input uses `useCustomValue` and `<FieldAnchor {...anchorProps} />`, an invisible input that stands for it in the form. Examples of all components are in `web/components/form/index.ts`; working ones are `FormMoney` and `FormDays` in `web/tests/components/form/`.
- A page puts its own controls into the header of `Layout` with `<HeaderContent>` (`web/components/header-content.tsx`), a portal: they keep the contexts of the page, such as `useCrud()`.
- Login: the API keeps the tokens in cookies, so the client never handles them. `AuthGate` (inside `ConfigGate`, above `Layout`) shows `LoginPage` until `/users/me/` returns a user. On 401 `RequestService` calls `/auth/refresh` once and repeats the request; if that fails too, `web/query-client.ts` ends the session. Use `AuthService` hooks (`useCurrentUser`, `useLogin`, `useLogout`).
- Server data lives in TanStack Query (`useQuery`, `useMutation`); services do not store it. In cruds each action is a pair: a `use*` hook (`useIndex`, `useShow`, `useCreate`...) that wraps `useQuery` or `useMutation` and follows the rules of hooks, and a plain `fetch*` request (`fetchIndex`...) that can be called anywhere. Mutations invalidate all queries of their resource. `RequestService.fetch` throws `RequestError` for non-2xx responses.
- Imports: never climb with `../`. Use the prefixes from `paths` in `tsconfig.json`: `app-components/`, `app-pages/`, `app-services/`, `app-libs/`, `app-stylesheets/`, `app-fixtures/` (`tests/fixtures/`, data shared with the Python tests), and `app-web/` for files directly in `web/` (`app-web/registry`). `./` is fine for files in the same folder or below it. Vite and Vitest read the same `paths`.
- API URLs are not hardcoded: `UrlProvider` builds them from templates in `config/web_config.yml`. `npm run update-config` converts that file to `public/config/config.json`, which the client fetches at startup. The `public/config/` directory is gitignored and must exist first.
- `npm run dev:nginx` runs the client for a shared local nginx, at `http://localhost/db-inventory/`; the locations to paste into it are in `config/nginx/db-inventory.test.conf`. `DBINVENTORY_BASE_PATH` sets the path of the client: build local URLs from `import.meta.env.BASE_URL`, never from `/`.
- Production: `config/nginx/db-inventory.conf` serves the client and proxies `/api/` to uvicorn. Build the client with `DBINVENTORY_ORIGIN_FROM_BASE=true DBINVENTORY_API_BASE_PATH=/api/ npm run update-config` before `npm run build` (`npm run dev` overwrites the generated config).
