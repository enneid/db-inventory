
import {  singleton } from "tsyringe";
import { ActionTemplates, ApiModuleConfig, ApiResourceConfig, ApiRootConfig } from './app-config';
import { ConfigService } from './config-service';
import { difference, extend, isNumber, isString, keys, omit } from "lodash";
import { EvalTemplateWithDependencies } from "app-libs/templates";
import { EvalSimpleValues } from "app-libs/utils";


export type UriPath = string|{module: string, resource: string, action: string}
export type UriParams ={url: string, method: string, params: Record<string, any>, options: {usecredentials?: boolean, corsmode?: RequestMode}}


@singleton()
export class UrlProvider{
    
    constructor(public config: ConfigService) {
    }

    // prepared with the first url, when the config is already loaded
    protected get root(){
        return this._root ??= this.prepareRoot("api.root")
    }

    getApiUri(action: UriPath, params?: Object): UriParams{
        params = params || {};
        let [path, method, path_params] = this.determinePathTemplate(action)
        let templates = extend({}, this.root, {path: path, method: method}, path_params)
        // params fill only the keys the config does not define, so a filter like {resource: ...} can't change the url
        let template_keys = keys(templates)
        let [url, , used_keys] = EvalTemplateWithDependencies("action_url", templates, omit(params, template_keys));
        return {url: url, method: method, params: omit(params, difference(used_keys, template_keys)), options: {
            usecredentials:this.config.getConfig("api.root.credentials", false, "boolean"), 
            corsmode: this.config.getConfig("api.root.corsmode", 'cors')
        }};
    }

    determinePathTemplate(action: UriPath): [string, string, Object]{
        let api = this.config.getConfig("api")
        if(typeof action=="string") return [api[`${action}_path`], api[`${action}_method`], {}]

        // module and resource names are known only at runtime, so they are checked here
        let module = (api as any as Record<string, ApiModuleConfig>)[action.module]
        if(!module?.module) throw new Error(`url module ${action.module} not defined`)
        let resource = (module as any as Record<string, ApiResourceConfig>)[action.resource]
        if(!resource?.resource) throw new Error(`url resource ${action.resource} not defined`)

        let crud_path = resource.crud_path || module.crud_path || api.root.crud_path
        let actions: ActionTemplates = resource[`${action.action}_path`] ? resource : (resource.crud || module.crud || api.root.crud)
        return [
            actions[`${action.action}_path`],
            actions[`${action.action}_method`],
            {module: action.module, resource: action.resource, crud_path: crud_path}
        ]
    }

    private prepareRoot(name: "api.root", eval_origin = true){
        let root = extend({}, this.config.getConfig(name))
        if(isNumber(root["port"]) || (root["port"] && isString(root["port"]) && root["port"][0] != ":") ) root["port"] = ":"+root["port"];
        let ev = {}
        if(EvalSimpleValues("boolean",root["from_base"])){
            root["origin_url"] = location.origin;
        }else{
            EvalTemplateWithDependencies("origin_url", root, ev)
        }
        return extend({}, root, ev)
    }

    private _root: ApiRootConfig


}