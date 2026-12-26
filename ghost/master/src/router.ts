import {KirariMiddlewareFunction,shioriContext} from "kiraricore.js"

interface RoutingRadixNode {
    path: string;
    paramName?: string;
    wildcard?: boolean;
    children: Map<string, RoutingRadixNode>;
    handlers: RouterMiddlewareFunction[];
}

export type RouterMiddlewareFunction = (ctx: RouterContext, next: () => void) => void;


export interface RouterContext extends InjectedRouterContext {
    path: string;
    search: string;
    params: Record<string, string>;
}

export interface InjectedRouterContext extends shioriContext {
    /**
     * 
     * @param path 
     * @param params URLSearchParams-like String
     */
    toRoute(path: string, params?: string): void;
}

export class Router {
    private root: RoutingRadixNode;

    constructor() {
        this.root = {
            path: "",
            children: new Map(),
            handlers: []
        }
    }

    add(path: string, ...handlers: RouterMiddlewareFunction[]): this {
        if (!handlers.length) {
            return this;
        }

        const segments = this.splitPath(path);
        let current = this.root;

        for (let index = 0; index < segments.length; index++) {
            const segment = segments[index];
            const isParam = segment.startsWith(":");
            const isWildcard = segment.startsWith("*");

            if (isWildcard && index !== segments.length - 1) {
                throw new Error("Wildcard segment must be the last segment: " + path);
            }

            let nodeKey = segment;
            let paramName: string | undefined;

            if (isParam || isWildcard) {
                paramName = segment.slice(1) || (isWildcard ? "wildcard" : "param");
                nodeKey = isWildcard ? "*" : ":";
            }

            let child = current.children.get(nodeKey);
            if (!child) {
                child = {
                    path: segment,
                    paramName,
                    wildcard: isWildcard,
                    children: new Map(),
                    handlers: []
                };
                current.children.set(nodeKey, child);
            } else if (paramName && !child.paramName) {
                child.paramName = paramName;
            }

            current = child;

            if (isWildcard) {
                break;
            }
        }

        current.handlers.push(...handlers);
        return this;
    }

    match(path: string): { params: Record<string, string>, handlers: RouterMiddlewareFunction[] } | null {
        const segments = this.splitPath(path);
        let current = this.root;
        const params: Record<string, string> = {};

        for (let index = 0; index < segments.length; index++) {
            const segment = segments[index];
            let child = current.children.get(segment);

            if (!child) {
                // Try to match a parameter or wildcard node
                for (const [key, node] of current.children.entries()) {
                    if (node.paramName) {
                        params[node.paramName] = segment;
                        child = node;
                        break;
                    } else if (node.wildcard) {
                        params[node.paramName || "wildcard"] = segment;
                        child = node;
                        break;
                    }
                }
            }

            if (!child) {
                return null;
            }

            current = child;
        }

        return { params, handlers: current.handlers };
    }

    private splitPath(path: string): string[] {
        if (path === "/") {
            return [];
        }

        return path.split("/").filter(Boolean);
    }

    routes(): KirariMiddlewareFunction{
        return (ctx:RouterContext, next) => {
            ctx.toRoute = (path,search) => {
                const matchResult = this.match(path);
                if (matchResult) {
                    ctx.params = matchResult.params;
                    const handlers = matchResult.handlers;
                }
            };
            next();
        }
    }
}
