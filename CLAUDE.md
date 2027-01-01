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

yarn e2e                                    # Playwright, with its own database, API and client; yarn e2e resources, yarn e2e -g "typo"
yarn e2e:ui                                 # the same step by step, at http://localhost:15180
yarn e2e:serve                              # the application to click in with the MCP server playwright, at http://127.0.0.1:15175

pipenv run python -i console.py --sandbox   # REPL with db, models and cruds(); rolled back on exit
```

`run` executes `scripts/<name>.py` with the project on `sys.path`. No linter is configured.

Settings come from `config/settings.yml`, overridden by `DB_INVENTORY_*` environment variables. In the devcontainer, PostgreSQL runs outside the container, at `host.docker.internal`.

Alembic autogenerate does not work as is: `migrations/env.py` uses `Base.metadata` without importing `app.models`.

## Backend architecture

Request flow: router → role guard → `*Cruds` object → model.

- **Routers** are produced by `__define_crud_router__` (`app/routes/__define_crud_router__.py`), which builds index/count/create/get/update/delete from a Cruds class and schemes. Use `exclude` to drop actions; add custom endpoints to the returned router. Create and update read JSON bodies and return the record. `PUT /{id}` takes any subset of the fields of the Cruds' `__change_scheme__` and changes only those; it is excluded for entries, the audit log, like create and delete: only `ResourceCruds` writes them.
- **Guards**: the `roles` map assigns each action a `(Role, source)` pair, where `source` is a dependency returning the department id to check against. Missing actions fall back to `"default"`, then to admin only. `count` uses the `index` guard. An optional third element, `owner`, returns a user id: that user is let in without the role (`entry_router.py`). Custom endpoints are not covered by the map and need `require_guard(...)` themselves. Roles (`app/roles.py`) form an inheritance chain: each one also admits everyone its parent admits (Admin → Supervisor → DepartmentUser → Base).
- **Cruds** (`app/cruds/base_cruds.py`) are created per request with the session, current user and optional `record_id`; `.record` loads lazily. Customise through hooks such as `prepare_create` and `filter_query`. Lists are paged: `limit` (100 by default, -1 for all) and `offset`; `/count` gives the number of records on all pages, with the same filters. An `order_query` has to give a unique order, or records repeat on the next page. `fuzzy_score` (`app/libs/fuzzy_search.py`, needs the `pg_trgm` extension) is for text filters: see `search` in `ResourceCruds`. Caveat: `generic_prepare_update`, used on create, skips falsy values (`prepare_update` does not).
- **Authentication** (`app/authentication.py`): `get_current_user` reads the access token from the `Authorization` header or the `db_inventory_access_token` cookie. `/auth/login`, `/auth/refresh` and `/auth/logout` manage the cookies for the web client; `/token` returns a bearer token for Swagger and other clients. `PUT /users/{id}/change_password`: users change their own password and must give the old one (admins too); an admin sets the password of any other user without it. `UserCruds` does not let users delete their own account or change their own role, so an admin always remains. Tokens carry a `type`, so a refresh token is not accepted as an access token. Cookie flags, lifetimes and allowed CORS origins are in `config/settings.yml` (`auth`). In production set `DB_INVENTORY_SECRET_KEY`, `DB_INVENTORY_COOKIE_SECURE=true` and `DB_INVENTORY_ALLOWED_ORIGINS`.
- **Errors**: raise `AppError` subclasses (`app/errors.py`) with a `status_code`. A missing record is `RecordNotFound` (404), and a unique constraint violation is turned into 409 (`code CA already exists`). `InvalidResourceParam` returns a list of `{param, rule}` codes in `detail` (`ResourceRule` in `app/schemes/resource_problem.py`), so all validation problems are reported together and the client translates them. A foreign key to a missing record is 422 (`department_id 999 does not exist`), and so is any value the database rejects (`DataError`): this is only a safety net, a field should have a rule of its own.
- **Validation**: rules are simple functions with parameters (`max_bytes(72)`, `app/libs/validators.py`; in the client `maxBytes(72)`, `web/libs/validators.ts`, for `validate` of a form component). `app/schemes/fields.py` makes types of them (`Name`, `Password`, `RoleName`, `Amount`, `Text`, `JsonObject`). Every text that is saved needs one of them, never a plain `str`: half of a surrogate pair in one record makes the whole list answer 500. Use these types only in schemes for writing (`UserCreate`, `UserChange`, `DepartmentChange`): the ones for reading have to accept every saved record. Put a validator in `Annotated`, not in `@field_validator`, because `__partial_scheme__` copies only the first.

- **Logging** (`app/setup/logging.py`, `logger` in `config/settings.yml`): every change and login is one line (`ADMIN(1) update User 45 LUKI: role`), in the console and in `logs/log.log`, which is rotated. `BaseCruds` logs create, update and delete; a Cruds method that changes data without them has to call `self.log_action(...)`. Give names of the changed fields, never their values. `RequestLogMiddleware` (`app/libs/request_log.py`) adds a line for every request with its time (`403 PUT /resources/20/set 8 ms: permission denied`): successful changes and 401 at INFO, other 4xx at WARNING, 500 at ERROR with the traceback, and requests over `slow_request_ms` at least at WARNING. An error handler gives the reason with `set_reject_reason`; never put the query, body or values from a 422 there. The access log of uvicorn is off in `server.py`. Successful reads and SQL are at DEBUG: `DB_INVENTORY_LOG_LEVEL=DEBUG` shows them in the console, `filelevel` is the level of the file. `hide_parameters` (true by default) hides the values in queries and database errors. Password hashes are masked with any setting, and rows of the results are never logged. `DB_INVENTORY_LOG_FILE=` (empty) turns the file off, as `tests/conftest.py` does: two processes must not rotate one file.

### Resource types and params

Each department defines its own resource types in `jsondata["definitions"]` (example: `config/seed.yml`), parsed by `Department.types()` and `Department.params()`:

- `type` is the root parameter. The chosen type's `required` list decides which other parameters the resource has, and their order.
- `GET /departments/{id}/definitions` returns the parsed types and parameters, or 409 when old ones can not be read. Supervisors can read it for their own department; the other department endpoints are for admins only.
- Types are looked up by `name` ("softwood"), not by `code` ("SW").
- The same validation rules are in `ResourceSetup` (API) and `ResourceValidator` (`web/services/resource-validator.ts`). Change them together. Both run the cases from `tests/fixtures/resource_validation.json`: add new cases there, not in the test files.
- The definitions themselves have their rules in `DefinitionsValidator`, also on both sides (`app/services/definitions_validator.py`, `web/services/definitions-validator.ts`) and with common cases (`tests/fixtures/definitions_validation.json`). It checks all definitions, one type or one parameter, and gives a list of `{path, rule}`. `POST` and `PUT /departments` check first the shape (`DepartmentChange`, 422 in the format of FastAPI) and then these rules (`DepartmentsCruds`, 422 with the list in `detail`), only when `definitions` are sent. Changing them does not touch the existing resources.
- `ResourceSetup` (`app/services/resource_setup.py`) validates the values and builds `code` (`CA/SW/CEDAR/2X4`, unique) and `params` (`TYPE#SOFTWOOD SPECIES#CEDAR WOODSIZE#2X4`). The params format described in the comments of `seed.yml` is outdated.

Stock changes go through `ResourceCruds.make_operation`, which also writes an `Entry`, the audit log. The endpoints are `PUT /resources/{id}/push`, `/pop` and `/set` with a JSON body (`amount`, not negative, and an optional `message`). Department users can push and pop, but only supervisors and admins can set. Only an `ACTIVE` resource changes its amount (423 otherwise), and only an `OBSOLETE` one can be deleted (409); `LOCKED` allows neither. `PUT /resources/{id}` changes only `description` and `status`. Changes of the status and deleting are entries too. The row is locked during the change, and taking more than is left is `NotEnoughResource` (409). Entries copy the resource code, department code and username, so they stay readable after the referenced rows are deleted.

### Model conventions

- `DictDeepField` (`app/descriptors/`) exposes a key of the JSON `jsondata` column as an attribute. List such fields in the model's `__compute_fields__` so the constructor accepts them.
- `@validates` uppercases codes, names, usernames and roles on write; compare with uppercase values in queries.

## Tests

The `db` fixture runs each test on the configured database inside an outer transaction that is rolled back, so `commit()` in the code under test is safe. `login_as(role, department_id)` returns a client with authentication overridden.

Known bugs are pinned with `xfail(strict=True)`: fixing one makes its test fail until the marker is removed.

End-to-end tests are in `e2e/` (Playwright, `playwright.config.ts`). They never touch the stack of `yarn start`: the database `dbinventory_e2e` is dropped and built again when the servers start (`database/e2e_reset`), and each run brings its data back to the seed (`database/e2e_seed`, in the worker fixture `seed`), because in the UI mode the servers stay between the runs; both scripts refuse a name without `_e2e`, the API is on 18000 and the built client on 15174 with a config of its own (`DBINVENTORY_CONFIG_DIR`). In `yarn e2e:ui` restart the command to see changes of the application. The tests of one run share the database, so each one changes a different resource. `e2e/test.ts` has a separate test function for each preparation: `test` (nobody logged in), `testAdminPage`, `testUser` (a new user, not logged in) and `testUserPage`. `e2e/screens.spec.ts` saves pictures of the main pages to `e2e/.screens`: look at them after changing the layout. The log of the API is in `logs/e2e.log`.

To click in the application yourself, use the MCP server `playwright` (`/workspaces/hydepark/.mcp.json`, outside this repository; it is the `mcp` command of the installed Playwright). Start `yarn e2e:serve` in the background, open http://127.0.0.1:15175 (admin / admin) and stop it when you finish. It has its own API (18001) and database `dbinventory_mcp_e2e`, built from the seed at each start, so it can run next to `yarn start` and `yarn e2e`; a second one refuses to start. Use the address with 127.0.0.1, not localhost: this keeps its cookies apart from the ones of `yarn start`. It serves the built client: restart it after a change. Do not open the application of `yarn start` (15173) this way unless the user asks: it has the data of the user. What has to keep working belongs in a test in `e2e/`. Both stacks are defined in `e2e/servers.mts`.

## Frontend

Node 24, React 19, Vite 8, Vitest 5, TypeScript 7, React Router 8 (import from `react-router`), Chakra UI 3. Sources are in `web/`; `index.html`, `vite.config.mts` and `tsconfig.json` are in the repository root.

```bash
yarn dev                    # regenerates config.json, then starts Vite
yarn build
yarn test                   # Vitest in watch mode; `yarn vitest run` for a single run
yarn tsc --noEmit -p .      # type check; the build does not do it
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
- Translations use Lingui. Write UI texts in English inside macros (`<Trans>`, `<Plural>`, `useLingui` from `@lingui/react/macro`), then run `yarn extract` and fill in `web/locales/pl.po`. Commit the `.po` files; Vite compiles them, so there is no `compile` step. `lingui extract` fails if any file in `web/` has a syntax error.
- Never use Lingui macros in a file with a tsyringe class (`@singleton`, `@injectable`, `@scoped`): the macro transform loses the constructor types and injection fails with `TypeInfo not known for "Object"`. Put texts needed by services in a separate file.
- Services are plain classes injected with tsyringe; components get them with `useService(Token)` (`web/registry.ts`). Only `ConfigService.load()` is asynchronous: `ConfigGate` (above `Layout`) calls it and renders its children once the config is loaded, so everything that builds API URLs must be inside it.
- Each route gets its crud from `<CrudScope key="..." crud={DepartmentCruds}>`, which registers it as `CRUD` in a child container; components read it with `useCrud()` (`web/components/crud-scope.tsx`). The `key` must differ between routes. Cruds are `@scoped(Lifecycle.ContainerScoped)`.
- Pages of a resource live in their own folder, one file per crud action, named after it: `index-page.tsx` (the list), `show-page.tsx`, `draft-page.tsx` (new record, uses create), `edit-page.tsx` (uses update). Each exports one page (`DepartmentShowPage`) with a route of its own. Parts shared by several actions go to a separate file next to them (`form.tsx`). `routes.tsx` in the same folder defines the nested routes of the resource, with its `CrudScope`, and exports them as an element (`departmentRoutes`), because `<Routes>` accepts only `<Route>` elements, not components. `web/pages/admin/routes.tsx` groups the admin resources, and `App` only places the imported routes. The folder is a module: `index.ts` exports what the rest of the client may use (the routes and the guards), and nothing outside imports its other files. Files inside import each other directly, never through `index.ts`. Example: `web/pages/admin/departments/`.
- Access works like in the API: `web/libs/roles.ts` has the same roles as `app/roles.py`, and a check is a role with a `source` of the department. `<Route element={<Guard role={isAdmin} />}>` (`web/components/guard.tsx`) guards the routes inside; a component of its own in place of `Route` would not work, because `<Routes>` rejects it. `useCan(source)` checks single actions on a page (`can(resourceGuards.set)`), with the department of the loaded record. This only decides what is shown, the API still checks everything. Both sides run `tests/fixtures/role_access.json`: change roles and guards in both places and there. Each module has a map of its actions in `guards.ts` (`userGuards.update`), used by its routes, its pages and the menu.
- Lists use `ResourceList` (`web/components/resource-list.tsx`), which loads the records of the current `CrudScope` and handles loading, errors and an empty list. A resource defines only the `header` and `row` components, and optional `params`, the filters that the user can not change, and `filters`, inputs from `app-components/form` named like the filters of the API. The filters can also be in the header, in `<SlotContent name="header"><ListFilters>` with `compact` inputs, because the list reads them from the address (`web/pages/resources/index-page.tsx`). The page and filters are in the address (`useListParams` in `web/libs/use-list-params.ts`), so there can be one such list on a page. For options of a select use `useIndex({ limit: -1 })`.
- `web/pages/resources/`: `edit-page.tsx` changes only the description and status, and `operation-form.tsx` on the show page changes the amount. `resourceGuards` in `guards.ts` must match the guards in `resource_router.py`. `form.tsx` builds its fields from the department's definitions and checks them with `ResourceValidator` in `validate` of `Form`, and shows the problems from the API (`{param, rule}`) under the fields.
- History (`web/pages/entries/`): `<EntryHistory>` on a show page lists the entries of its record. `useEntryScope` adds the filter the API requires: admins read all entries, supervisors the ones of their department, others only their own.
- Forms: `<Form onSubmit={(values) => ...}>` (`app-components/form`) builds the object from the inputs inside, both the ones from `web/components/form/` and plain ones. A name with dots makes a nested object (`params.species`). The type of `values` is only declared, so the names of the inputs have to match it. Example: `web/pages/resources/form.tsx`. Optional `transform` changes the whole object, and `validate` returns errors by the names of the inputs. `errors` takes the ones found by the API, by the same names (`apiErrors` in the module of definitions); give it a new object only for a new answer. `web/libs/form-serializer.ts` (`readForm` with a typed map) is kept, but no form uses it. `defaultValue` of `Form` gives the values to the inputs by their names, and `parse` is the opposite of `transform`. Never use `form.get()`.
- Fields of a form use the components from the module `web/components/form/`. Import them only from `app-components/form` (`index.ts`); its files and folders starting with `_` are internal. What all inputs share (value, errors, entry in the form) is in the folder `_field-value/`, also with an `index.ts`; its files import the rest of the library by `app-components/form/_...`. Components: `FormText`, `FormSelect`, `FormNumber`, `FormCheckbox`, `FormTags` (a list of texts, on `TagsInput` of Chakra), or `FormField` around any other input. They show the label, help and validation error. Optional `validate` stops the form from being sent; optional `transform` changes the value given to `validate` and `onChange` and what `Form` reads (not `readForm`). `changeOn` says when `onChange` is called (`immediately`, `onLeave`, `afterPause(300)`; they are in `change-strategies.ts`, and new ones are simple functions too), also in groups and arrays, where `onlyValid` leaves out the wrong values (the change is given when the value becomes correct); `useChangeStrategy` is for what is not an input. Do not write timers for it in a page. `error` is a `MessageDescriptor` (`msg` macro), translated inside; `disabled` is only for the user: the value is still sent and checked, and the page decides what should not be (`required={!isLocked}`); a page maps its error codes to such texts (`web/pages/resources/rule-texts.ts`).
- Definitions of a department in a form: `DefinitionsField` from the module `web/pages/admin/departments/definitions/` (import only from its `index.ts`, also in the pages around it), one value made of `TypeField` and `ParamField`, each a `FormGroup` checked by `DefinitionsValidator`; the texts of the rules are in `rule-texts.ts`. In the form a type has ids of its parameters, not names, so changing a name keeps them (`form-values.ts`). `ArrayRows` is the common view of a `FormArray`: the add button, the empty text, the error and the focus. The department form sends the definitions only when they were changed. `fetchEdit` gives `null` for old ones that can not be read: the form then edits only the name and code, until the user enters them again.
- Tabs in a form: a hidden panel stays in the DOM (never `lazyMount` or `unmountOnExit`), or its values are not sent. The tab with an error has to be opened, because the browser says nothing about a wrong input that it can not focus: `useTabErrors` does it with the event `invalid` and `useFormErrors` from `app-components/form`. Give `hidden` to `Tabs.Content` yourself: Chakra removes it too late for the focus.
- Own inputs for forms: a few inputs that give one value go into `FormGroup` (`transform`, `parse`, `validate`; the names inside are relative to the group, and the inputs start with what `defaultValue` of the group, or of the form around, has under these names). `value` with `onChange` connects a group or an array with an object of the page in both directions; a change from the page goes only to the inputs whose part is different (`_use-linked-defaults.ts`), and a new record needs a new `key`. Repeated inputs or groups go into `FormArray`, which gives an array and has no look of its own: it passes `rows`, `add`, `remove`, `move` and `error` to a function that draws them. A control without an input uses `useCustomValue` and `<FieldAnchor {...anchorProps} />`, an invisible input that stands for it in the form. Examples of all components are in `web/components/form/index.ts`; working ones are `FormMoney` and `FormDays` in `web/tests/components/form/`.
- Look: `web/theme.ts` holds the differences from the default theme of Chakra (colours, borders, width of the fields); what one place needs stays in the props of its component. Do not write SCSS: `web/stylesheets/index.scss` is empty on purpose. The application is always light. `Layout` gives the pages their padding and maximum width, so a page does not set its own. Use `TextLink` for links in tables and text, and `FullPage` for what is shown in place of the whole layout (login, loading, errors). `/` has no page: `HomePage` redirects to the resources, or to the history for users who can not list them.
- Layout: `web/pages/layout/` has one `Layout` with a common main container, and what differs between the widths in separate files: `WideHeader` and `SideMenu`, or below `md` `NarrowHeader` (two rows) with `NavDrawer` (☰). Do not add responsive props (`{ base, md }`, `hideBelow`) there. Never render `<Outlet>` separately for each width: an unsaved form would be lost when the width changes. The menu (`NavMenu`) is there and not in the module below, because it imports the pages.
- `app-components/layout` is the module with the elements of the layout. A page fills the places of the layout with `<SlotContent name="header">` (also `side`, `mainTop`), a portal: the content keeps the contexts of the page, such as `useCrud()`. How to add a slot is in its `index.ts`.
- In new code write `Flex` and `Box` only with `data-role` as the first attribute, which says what the element is for (`<Box data-role="side-menu-container" as="aside">`); it is also visible in the dev tools. Keep `as` for `header`, `aside`, `main` and `nav`: screen readers use them.
- Login: the API keeps the tokens in cookies, so the client never handles them. `AuthGate` (inside `ConfigGate`, above `Layout`) shows `LoginPage` until there is a session. The session is a query of `AuthService` that calls `/auth/refresh`: at the start, when the tab gets focus, and after 80% of `expires_in` (seconds, returned by `/auth/login` and `/auth/refresh`). Only `AuthGate` may use `useSession`, because each use has its own timer; other components read the user with `useCurrentUser`. `RequestService` knows nothing about sessions and does not repeat requests. A 401 is therefore an exception (a computer that was asleep): `sessionRecovery`, connected in `web/query-client.ts`, refreshes the session, and every successful refresh loads the rejected queries again; a query rejected again after that ends the session. A rejected mutation has to be sent again by the user. Use `AuthService` hooks (`useCurrentUser`, `useLogin`, `useLogout`).
- Server data lives in TanStack Query (`useQuery`, `useMutation`); services do not store it. In cruds each action is a pair: a `use*` hook (`useIndex`, `useShow`, `useCreate`...) that wraps `useQuery` or `useMutation` and follows the rules of hooks, and a plain `fetch*` request (`fetchIndex`...) that can be called anywhere. Mutations invalidate all queries of their resource. `RequestService.fetch` throws `RequestError` for non-2xx responses.
- Imports: never climb with `../`. Use the prefixes from `paths` in `tsconfig.json`: `app-components/`, `app-pages/`, `app-services/`, `app-libs/`, `app-stylesheets/`, `app-fixtures/` (`tests/fixtures/`, data shared with the Python tests), and `app-web/` for files directly in `web/` (`app-web/registry`). `./` is fine for files in the same folder or below it. Vite and Vitest read the same `paths`.
- API URLs are not hardcoded: `UrlProvider` builds them from templates in `config/web_config.yml`. `yarn update-config` converts that file to `public/config/config.json`, which the client fetches at startup. The `public/config/` directory is gitignored.
- `yarn dev:nginx` runs the client for a shared local nginx, at `http://localhost/db-inventory/`; the locations to paste into it are in `config/nginx/db-inventory.test.conf`. `DBINVENTORY_BASE_PATH` sets the path of the client: build local URLs from `import.meta.env.BASE_URL`, never from `/`.
- Production: `config/nginx/db-inventory.conf` serves the client and proxies `/api/` to uvicorn. Build the client with `DBINVENTORY_ORIGIN_FROM_BASE=true DBINVENTORY_API_BASE_PATH=/api/ yarn update-config` before `yarn build` (`yarn dev` overwrites the generated config).
