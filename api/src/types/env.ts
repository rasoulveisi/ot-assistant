export type Bindings = {
  DB: D1Database;
  CLERK_PUBLISHABLE_KEY: string;
  CLERK_SECRET_KEY: string;
  CLERK_JWKS_URL?: string;
  CLERK_ISSUER?: string;
  OPENROUTER_API_KEY: string;
  APP_ENV: string;
  CORS_ORIGIN: string;
  AI_BASE_URL: string;
  AI_MODEL_PRIMARY: string;
  AI_MODEL_FALLBACK: string;
  BACKOFFICE_SECRET?: string;
};

export type AppRole = 'therapist' | 'client' | 'admin' | 'none';

export type AuthContext = {
  userId: string;
  role: AppRole;
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
