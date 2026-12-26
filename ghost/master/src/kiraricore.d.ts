// kiraricore.d.ts

import type { RequestObject } from './kashiwazakiParser.mjs';

export interface KirariCoreConfig {
    protocol?: "SHIORI" | "SAORI" | "PLUGIN" | "HEADLINE";
}

export interface DefaultState extends Record<string, unknown> {}

export type KirariMiddlewareFunction<
    StateT = DefaultState,
    AppT = KirariCore
> = (ctx: shioriContext<StateT, AppT>, next: () => void) => void;

export class KirariCore {
    EnvVar: Record<string, unknown>;
    config: KirariCoreConfig;
    protocol: "SHIORI" | "SAORI" | "PLUGIN" | "HEADLINE";
    parser: unknown;
    middleware: KirariMiddlewareFunction<any, any>[];
    eventListener: {
        GET: Record<string, KirariMiddlewareFunction<any, any>>;
        NOTIFY: Record<string, KirariMiddlewareFunction<any, any>>;
    };

    constructor(config?: KirariCoreConfig);

    use<StateT = DefaultState, AppT = KirariCore>(fn: KirariMiddlewareFunction<StateT, AppT>): void;

    addEventListener<StateT = DefaultState, AppT = KirariCore>(methods: string | string[], id: string, fn: KirariMiddlewareFunction<StateT, AppT>): void;

    get<StateT = DefaultState, AppT = KirariCore>(id: string, fn: KirariMiddlewareFunction<StateT, AppT>): void;

    notify<StateT = DefaultState, AppT = KirariCore>(id: string, fn: (ctx: shioriContext<StateT, AppT>) => void): void;

    dispatch(rawRequest: string): string;
}

export interface ShioriRequest {
    method: string;
    version: string;
    protocol: string;
    headers: Record<string, string>;
    reference: string[];
}

export interface ShioriResponse {
    code: number;
    headers: Record<string, string>;
    body: string | undefined;
}

export class shioriContext<
    StateT = DefaultState,
    AppT = KirariCore
> {
    ctxid: string;
    app: AppT;
    state: StateT;
    req: ShioriRequest;
    res: ShioriResponse;
    responseSent: boolean;
    _responseString: string;

    constructor(ctxid: string, parseResult: RequestObject | null, app: AppT);

    _error400(err: Error): string;

    onError(err: Error, level: 'info' | 'notice' | 'warning' | 'error' | 'critical', edesp?: string): void;

    responseStart(): void;
}
