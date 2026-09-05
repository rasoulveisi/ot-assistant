import express from 'express';
import cors from 'cors';
import type { Bindings } from './types/env';

import { createExpressClerkAuth } from './middleware/auth';
import { createMeRouter } from './routes/me';
import { createAiRouter } from './routes/ai';
import { createBackofficeRouter } from './routes/backoffice';
import { createClientsRouter } from './routes/clients';
import { createPlansRouter } from './routes/plans';
import { createMessagesRouter } from './routes/messages';
import { createProgressRouter } from './routes/progress';
import { openapiSpec } from './openapi';

const swaggerHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>OT Assistant API - Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;

export const createExpressApp = (bindings: Bindings): express.Express => {
  const app = express();

  const allowedOrigins = [
    'http://localhost:4200',
    'https://ot-assitant.netlify.app',
    'https://ot-assistant.netlify.app',
    'https://ot-assistant.otconnect.ir',
    'http://ot-assistant.otconnect.ir',
    'https://ot-api-dev.otconnect.ir',
    'http://ot-api-dev.otconnect.ir',
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.includes(origin) ||
          origin.endsWith('.netlify.app') ||
          origin.endsWith('.pages.dev')
        ) {
          return callback(null, true);
        }
        if (bindings.CORS_ORIGIN) {
          if (bindings.CORS_ORIGIN === '*') {
            return callback(null, true);
          }
          const envOrigins = bindings.CORS_ORIGIN.split(',').map((o) => o.trim());
          if (envOrigins.includes(origin)) {
            return callback(null, true);
          }
        }
        return callback(null, true);
      },
      credentials: true,
      methods: ['POST', 'GET', 'OPTIONS', 'PATCH', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Dev-User'],
      maxAge: 600,
    }),
  );

  app.use(express.json());

  // Public endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/openapi.json', (_req, res) => {
    res.json(openapiSpec);
  });

  app.get('/swagger', (_req, res) => {
    res.type('html').send(swaggerHtml);
  });

  // Authenticated API routes
  const authMiddleware = createExpressClerkAuth({
    DB: bindings.DB,
    APP_ENV: bindings.APP_ENV,
    BACKOFFICE_SECRET: bindings.BACKOFFICE_SECRET,
    CLERK_JWKS_URL: bindings.CLERK_JWKS_URL,
    CLERK_ISSUER: bindings.CLERK_ISSUER,
  });

  app.use('/api/v1', authMiddleware);

  app.use('/api/v1/me', createMeRouter(bindings));
  app.use('/api/v1/ai', createAiRouter(bindings));
  app.use('/api/v1/backoffice', createBackofficeRouter(bindings));
  app.use('/api/v1/clients', createClientsRouter(bindings));
  app.use('/api/v1/plans', createPlansRouter(bindings));
  app.use('/api/v1/messages', createMessagesRouter(bindings));
  app.use('/api/v1/progress', createProgressRouter(bindings));

  // Centralized error handler
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      console.error('Unhandled error:', err);
      if (res.headersSent) {
        return next(err);
      }
      res.status(500).json({
        error: 'Internal Server Error',
        message: err.message || 'Internal Server Error',
      });
    },
  );

  return app;
};
