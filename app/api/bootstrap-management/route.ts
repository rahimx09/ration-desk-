import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { provisionAccount } from "@/lib/account-service";
import { createAuthzStore } from "@/lib/authz-store";
import { ensureAuthSchema } from "@/lib/auth";

function isBootstrapSecretValid(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected || expected.length < 32) {
    return false;
  }
  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export async function POST(request: NextRequest) {
  const configuredSecret = process.env.BOOTSTRAP_MANAGEMENT_SECRET;
  if (!isBootstrapSecretValid(request.headers.get("authorization")?.replace(/^Bearer /u, "") ?? null, configuredSecret)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await ensureAuthSchema();
  const authz = createAuthzStore();
  try {
    authz.initialize();
    if (authz.hasManagementAccount()) {
      return NextResponse.json({ error: "Initial management setup has already been completed." }, { status: 409 });
    }
  } finally {
    authz.close();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("name" in body) ||
    !("username" in body) ||
    !("password" in body) ||
    typeof body.name !== "string" ||
    typeof body.username !== "string" ||
    typeof body.password !== "string" ||
    body.name.trim().length === 0 ||
    body.name.trim().length > 100 ||
    !/^[a-zA-Z0-9_.]{6,30}$/u.test(body.username) ||
    body.password.length < 12 ||
    body.password.length > 128
  ) {
    return NextResponse.json(
      { error: "Enter a name, a 6-30 character username, and a password of at least 12 characters." },
      { status: 400 },
    );
  }

  try {
    await provisionAccount({
      name: body.name.trim(),
      role: "management",
      familyCnic: null,
      createdBy: null,
      temporary: false,
      bootstrap: true,
      username: body.username,
      password: body.password,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Initial management setup could not be completed." },
      { status: 409 },
    );
  }
}
