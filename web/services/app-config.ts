import { DeepPath, DeepPathValue } from "app-libs/deep-value";

// Shape of config/web_config.yml, served to the client as /config/config.json.

// Value taken from an environment variable (${NAME:default}): always a string, also for numbers and booleans.
type EnvValue = string

export type HttpMethod = "get"|"post"|"put"|"patch"|"delete"

// <action>_path and <action>_method pairs
export interface ActionTemplates {
    [path: `${string}_path`]: string
    [method: `${string}_method`]: HttpMethod
}

interface CrudOverrides {
    crud_path?: string
    crud?: ActionTemplates
}

export interface ApiRootConfig {
    host: EnvValue
    protocol: EnvValue
    port: EnvValue
    origin_url: string
    base_path: EnvValue
    action_url: string
    corsmode: RequestMode
    credentials: EnvValue
    from_base: EnvValue
    crud_path: string
    crud_member_path: string
    crud: ActionTemplates
}

export interface ApiResourceConfig extends CrudOverrides, ActionTemplates {
    resource: string
}

export interface ApiModuleConfig extends CrudOverrides {
    module: string
}

export interface ApiConfig extends ActionTemplates {
    root: ApiRootConfig
    admin: ApiModuleConfig & {
        departments: ApiResourceConfig & {
            definitions_path: string
            definitions_method: HttpMethod
        }
        users: ApiResourceConfig & {
            change_password_path: string
            change_password_method: HttpMethod
        }
    }
    client: ApiModuleConfig & {
        resources: ApiResourceConfig & {
            push_path: string
            push_method: HttpMethod
            pop_path: string
            pop_method: HttpMethod
            set_path: string
            set_method: HttpMethod
        }
        entries: ApiResourceConfig
    }
}

export interface AppConfig {
    api: ApiConfig
}

export type ConfigPath = DeepPath<AppConfig>
export type ConfigValue<P extends ConfigPath> = DeepPathValue<AppConfig, P>
