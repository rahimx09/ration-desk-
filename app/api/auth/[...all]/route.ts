import { ensureAuthSchema, getAuth } from "@/lib/auth";

async function handle(request: Request): Promise<Response> {
  await ensureAuthSchema();
  return getAuth().handler(request);
}

export const GET = handle;
export const POST = handle;
