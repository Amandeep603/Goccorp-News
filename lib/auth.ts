import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { AuthOptions, type Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import {
  ALLOWED_ADMIN_ROLES as ADMIN_ROLE_LIST,
  getConfiguredAuthSecret,
  getRequiredAuthSecret,
  isSecureSessionCookie,
} from "@/lib/authConfig";

export const ALLOWED_ADMIN_ROLES: string[] = [...ADMIN_ROLE_LIST];

const secureCookies = isSecureSessionCookie();

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "admin@govcorpnews.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const user = await prisma.adminUser.findUnique({
          where: { email: credentials.email.toLowerCase().trim() },
        });

        if (!user || !user.password) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  useSecureCookies: secureCookies,
  cookies: {
    sessionToken: {
      name: secureCookies
        ? "__Secure-next-auth.session-token"
        : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: secureCookies,
      },
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.mustChangePassword = (user as { mustChangePassword?: boolean }).mustChangePassword;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { id?: string }).id = token.id as string;
        (session.user as { role?: string }).role = token.role as string;
        (session.user as { mustChangePassword?: boolean }).mustChangePassword =
          token.mustChangePassword as boolean;
      }
      return session;
    },
  },
  secret: getConfiguredAuthSecret(),
  pages: {
    signIn: "/admin/login",
  },
};

export interface SessionValidationResult {
  authorized: boolean;
  errorResponse: NextResponse | null;
  session: Session | null;
}

/**
 * Validates that an active authenticated session exists AND has an authorized role.
 * Returns { authorized: true, session } or { authorized: false, errorResponse }.
 */
export async function validateAdminSession(
  allowedRoles: readonly string[] = ALLOWED_ADMIN_ROLES
): Promise<SessionValidationResult> {
  getRequiredAuthSecret();
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return {
      authorized: false,
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Please sign in to access this resource." },
        { status: 401 }
      ),
      session: null,
    };
  }

  const userRole = (session.user as { role?: string }).role || "editor";

  if (!allowedRoles.includes(userRole)) {
    return {
      authorized: false,
      errorResponse: NextResponse.json(
        { error: "Forbidden. Your role does not have permission for this operation." },
        { status: 403 }
      ),
      session,
    };
  }

  return {
    authorized: true,
    errorResponse: null,
    session,
  };
}
