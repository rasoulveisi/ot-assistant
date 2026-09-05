import { httpServerHandler } from 'cloudflare:node';
import { env as workerEnv } from 'cloudflare:workers';
import type { Bindings } from './types/env';
import { createExpressApp } from './app';

export { createExpressApp };

let currentEnv: Bindings | null = null;

const dynamicBindings = new Proxy({} as Bindings, {
  get(_target, prop) {
    if (currentEnv && (currentEnv as any)[prop] !== undefined) {
      return (currentEnv as any)[prop];
    }
    return (workerEnv as any)?.[prop];
  },
});

const expressApp = createExpressApp(dynamicBindings);
expressApp.listen(8787);

const nodeHandler = httpServerHandler(8787) as any;

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    currentEnv = env;
    if (typeof nodeHandler === 'function') {
      return nodeHandler(request, env, ctx);
    }
    return nodeHandler.fetch(request, env, ctx);
  },
};






