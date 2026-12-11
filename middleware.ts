import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/register", "/accept-invite"];
const AUTH_PATHS = [
  "/dashboard",
  "/clients",
  "/invoices",
  "/cashflow",
  "/settings",
  "/vendors",
  "/onboarding",
  "/reports",
  "/select-business",
  "/no-business",
  "/expenses",
  "/help",
];

export function middleware(request: NextRequest) {
  const token = request.cookies.get("auth-token")?.value;
  const pathname = request.nextUrl.pathname;

  const isPublicPath = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  const isProtectedPath = AUTH_PATHS.some((p) => pathname.startsWith(p));
  const isAcceptInvite = pathname.startsWith("/accept-invite");

  if (!token && isProtectedPath) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (token && isPublicPath && !isAcceptInvite) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
