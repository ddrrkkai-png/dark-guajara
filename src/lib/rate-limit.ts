/**
 * Rate limit em memória por instância serverless.
 *
 * Limitação honesta: no Netlify cada instância tem sua própria memória,
 * então isto reduz abuso grosseiro, mas não é uma barreira global.
 * Em produção, plugar Upstash Redis mantendo esta interface
 * (ver docs/SECURITY.md). O Supabase Auth também tem rate limits próprios
 * para login, cadastro e MFA — configure no painel.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "desconhecido";
  return `${scope}:${ip}`;
}
