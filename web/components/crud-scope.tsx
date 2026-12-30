import { ReactNode, use, useEffect, useState } from "react";
import { DependencyContainer, InjectionToken } from "tsyringe";
import { Registry, useService } from "app-web/registry";
import { CRUD, CrudBase, Id } from "app-services/cruds/crud-base";

// crud of the current route
export const useCrud = <T extends { id: Id }>() => useService(CRUD) as CrudBase<T>

interface CrudScopeProps {
  crud: InjectionToken<CrudBase<any, any>>
  children: ReactNode
}

function useCrudScope(crud: CrudScopeProps["crud"]) {
  const parent = use(Registry)
  const [scope, setScope] = useState<DependencyContainer | null>(null)

  // created in an effect, because StrictMode disposes the first container right after mounting
  useEffect(() => {
    const child = parent.createChildContainer()
    child.register(CRUD, { useToken: crud })
    setScope(child)
    return () => { child.dispose() }
  }, [parent, crud])

  return { scope }
}

// Needs a different key on each route: otherwise React reuses the scope with the previous crud.
export function CrudScope({ crud, children }: CrudScopeProps) {
  const { scope } = useCrudScope(crud)

  if (!scope) return null
  return <Registry value={scope}>{children}</Registry>
}
