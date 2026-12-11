import { ServiceError } from "@/lib/services/errors";
import { getCurrentUser } from "@/lib/auth";
import type { PublicUser } from "@/lib/domain";
import { formatZodError } from "@/lib/validations/schemas";
import type { ZodType } from "zod";

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function jsonOk(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function requireUser(): Promise<PublicUser | Response> {
  const user = await getCurrentUser();
  if (!user) return jsonError("Authentication required.", 401);
  return user;
}

export function isUser(value: PublicUser | Response): value is PublicUser {
  return !(value instanceof Response);
}

export async function readBody<T>(request: Request, schema: ZodType<T>): Promise<{ data: T } | { response: Response }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: jsonError("Request body must be JSON.", 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { response: jsonError(formatZodError(parsed.error), 400) };
  return { data: parsed.data };
}

export function serviceError(error: unknown) {
  if (error instanceof ServiceError) return jsonError(error.message, error.status);
  console.error(error instanceof Error ? error.message : "Request failed");
  return jsonError("The request could not be completed.", 500);
}
