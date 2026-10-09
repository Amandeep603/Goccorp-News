import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

const nextAuthHandler = NextAuth(authOptions);

export { nextAuthHandler as GET };

export async function POST(req: Request, ctx: any) {
  const url = new URL(req.url);

  // Apply rate limiting specifically to signin and callback login attempts
  if (
    url.pathname.includes("/signin") ||
    url.pathname.includes("/callback")
  ) {
    const { getClientIp, checkRateLimit } = await import("@/lib/rateLimit");
    const ip = getClientIp(req);
    const { success, reset } = checkRateLimit(ip, "auth-login", 5, 60000);

    if (!success) {
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      return new Response(
        JSON.stringify({
          error: "Too many login attempts. Please wait before trying again.",
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": retryAfter.toString(),
          },
        }
      );
    }
  }

  return nextAuthHandler(req, ctx);
}
