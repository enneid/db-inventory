import { inject, injectable, singleton } from 'tsyringe';
import { RequestService } from './request-service';
import { DeepValue } from 'app-libs/deep-value';
import { SimpleType, SimpleTypes, EvalSimpleValues } from "app-libs/utils";
import { AppConfig, ConfigPath, ConfigValue } from './app-config';

@singleton()
// @injectable()
export class ConfigService {
    constructor(public requests: RequestService){
    }

    config:  AppConfig

    // called once by ConfigGate, before anything reads the config
    async load(){
        return this.config = await this.requests.fetch<AppConfig>(`${import.meta.env.BASE_URL}config/config.json`)
    }

    // with simpletype the raw value is converted, e.g. "true" -> true
    getConfig<P extends ConfigPath, S extends SimpleType>(path: P, default_value: SimpleTypes[S], simpletype: S): SimpleTypes[S]
    getConfig<P extends ConfigPath>(path: P, default_value?: ConfigValue<P>): ConfigValue<P>
    getConfig(path: ConfigPath, default_value?: any, simpletype?: SimpleType): any{
        if(!this.config) throw new Error("config not loaded")
        let val = DeepValue(this.config, path)
        return val == void 0 ? default_value : EvalSimpleValues(simpletype, val)
    }

}

