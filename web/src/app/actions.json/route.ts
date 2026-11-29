import { NextResponse } from "next/server";
import { ACTION_HEADERS } from "@/lib/actions";

/** Tells Action clients which site URLs map to which Action endpoint. */
const RULES = {
  rules: [
    { pathPattern: "/challenge", apiPath: "/api/actions/daily" },
    { pathPattern: "/daily", apiPath: "/api/actions/daily" },
    { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
  ],
};

export function GET() {
  return NextResponse.json(RULES, { headers: ACTION_HEADERS });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_HEADERS });
}
