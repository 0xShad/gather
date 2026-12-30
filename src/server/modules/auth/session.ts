import { getAuth } from "@/server/auth/auth";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
}

export interface AuthSession {
  user: AuthenticatedUser;
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
}

export class UnauthorizedError extends Error {
  readonly code = "UNAUTHORIZED" as const;
  readonly status = 401;

  constructor(message = "Authentication is required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function getSessionFromRequest(request: Request): Promise<AuthSession | null> {
  const result = await getAuth().api.getSession({
    headers: request.headers,
  });

  if (!result || !result.user || !result.session) {
    return null;
  }

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      image: result.user.image ?? null,
      emailVerified: result.user.emailVerified,
      createdAt: result.user.createdAt,
    },
    session: {
      id: result.session.id,
      userId: result.session.userId,
      expiresAt: result.session.expiresAt,
    },
  };
}

export async function requireAuth(request: Request): Promise<AuthSession> {
  const session = await getSessionFromRequest(request);
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}
