import { createServer } from 'node:http';
import { httpServerHandler } from 'cloudflare:node';
import { env as workerEnv } from 'cloudflare:workers';
import type { Bindings } from './types/env';
import { createExpressApp } from './app';

export { createExpressApp };

const SERVER_PORT = 3000;
const appBindings = workerEnv as unknown as Bindings;
const expressApp = createExpressApp(appBindings);
const server = createServer(expressApp);
server.listen(SERVER_PORT);

const nodeHandler = httpServerHandler(SERVER_PORT) as unknown as {
  fetch: (request: Request, env: Bindings, ctx: ExecutionContext) => Promise<Response>;
};

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    if (typeof nodeHandler === 'function') {
      return (nodeHandler as any)(request, env, ctx);
    }
    return nodeHandler.fetch(request, env, ctx);
  },
};


