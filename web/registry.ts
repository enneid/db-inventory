import React, { use, useMemo } from "react";
import { container, InjectionToken } from "tsyringe";

export const Registry = React.createContext(container)

// for services with one instance per container (@singleton, ContainerScoped)
export function useService<T>(token: InjectionToken<T>): T {
  const registry = use(Registry)
  return useMemo(() => registry.resolve(token), [registry, token])
}
