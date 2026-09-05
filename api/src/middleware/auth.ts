import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { Bindings, AppRole, AuthContext } from '../types/env';

export type AuthBindings = Pick<
  Bindings,
  'DB' | 'APP_ENV' | 'BACKOFFICE_SECRET' | 'CLERK_JWKS_URL' | 'CLERK_ISSUER'
>;

type AuthHeaders = {
  authorization?: string | null;
  devUser?: string | null;
};

export type AuthLookup = AuthContext;

// Memory cache for JWKS keys to avoid fetching on every request
const cachedKeys: Record<string, any> = {};

function base64UrlDecode(str: string): Uint8Array {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

function decodeJwt(jwt: string) {
  const parts = jwt.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT format');

  const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));

  return { header, payload };
}

async function verifyClerkToken(jwt: string, jwksUri: string): Promise<any> {
  const { header, payload } = decodeJwt(jwt);

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && now > payload.exp) {
    throw new Error('JWT is expired');
  }
  if (payload.nbf && now < payload.nbf) {
    throw new Error('JWT is not active yet');
  }

  // Get matching JWK key
  let jwk = cachedKeys[header.kid];
  if (!jwk) {
    const res = await fetch(jwksUri);
    if (!res.ok) {
      throw new Error(`Failed to fetch JWKS from ${jwksUri}`);
    }
    const jwks = (await res.json()) as any;
    for (const key of jwks.keys) {
      cachedKeys[key.kid] = key;
    }
    jwk = cachedKeys[header.kid];
  }

  if (!jwk) {
    throw new Error('JWK not found');
  }

  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['verify'],
  );

  const parts = jwt.split('.');
  const message = new TextEncoder().encode(parts[0] + '.' + parts[1]);
  const signature = base64UrlDecode(parts[2]);

  const isValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    signature,
    message,
  );

  if (!isValid) {
    throw new Error('Invalid signature');
  }

  return payload;
}

export const resolveAuthLookup = async (
  headers: AuthHeaders,
  bindings: AuthBindings,
): Promise<AuthLookup> => {
  const token = headers.authorization?.trim();
  const devUser = headers.devUser?.trim();

  if (bindings.APP_ENV === 'development' && devUser) {
    if (devUser === 'therapist' || devUser === 'client' || devUser === 'admin') {
      return {
        userId: `mock-${devUser}-id`,
        role: devUser as AppRole,
      };
    }
  }

  if (!token?.startsWith('Bearer ')) {
    throw new Error('Missing bearer token');
  }

  const bearerToken = token.replace('Bearer ', '');

  if (bindings.BACKOFFICE_SECRET && bearerToken === bindings.BACKOFFICE_SECRET) {
    return {
      userId: 'backoffice',
      role: 'admin',
    };
  }

  const jwksUri =
    bindings.CLERK_JWKS_URL ||
    `${bindings.CLERK_ISSUER || 'https://settled-badger-61.clerk.accounts.dev'}/.well-known/jwks.json`;
  const payload = await verifyClerkToken(bearerToken, jwksUri);

  const user = await bindings.DB.prepare('SELECT role FROM users WHERE clerk_user_id = ?')
    .bind(payload.sub)
    .first<{ role: string }>();

  return {
    userId: payload.sub,
    role:
      user?.role === 'therapist' ||
      user?.role === 'client' ||
      user?.role === 'admin' ||
      user?.role === 'none'
        ? (user.role as AppRole)
        : 'client',
  };
};

export const createExpressClerkAuth = (bindings: AuthBindings): RequestHandler => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lookup = await resolveAuthLookup(
        {
          authorization: req.get('Authorization'),
          devUser: req.get('X-Dev-User'),
        },
        bindings,
      );

      req.auth = lookup;
      next();
    } catch (error) {
      console.error('Auth error', error);
      res.status(401).json({ error: 'Unauthorized', message: (error as Error).message });
    }
  };
};

export const requireRole = (allowedRoles: AppRole[]): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = req.auth?.role;
    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    next();
  };
};
