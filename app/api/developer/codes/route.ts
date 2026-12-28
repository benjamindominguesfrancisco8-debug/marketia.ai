import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const email = data?.claims?.email;
  if (error || typeof userId !== "string" || typeof email !== "string") {
    return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  }
  const allowlist = (process.env.PLATFORM_DEVELOPER_EMAILS || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (!allowlist.includes(email.toLowerCase())) return NextResponse.json({ error: "Acesso restrito ao desenvolvedor autorizado." }, { status: 403 });
  let admin;
  try { admin = createAdminClient(); } catch { return NextResponse.json({ error: "O serviço de códigos ainda não está configurado." }, { status: 503 }); }

  const code = `MKT-${randomBytes(18).toString("hex").toUpperCase()}`;
  const codeHash = createHash("sha256").update(code).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("developer_access_codes").insert({
    code_hash: codeHash, created_by: userId, expires_at: expiresAt,
  });
  if (insertError) return NextResponse.json({ error: "Não foi possível gerar o código." }, { status: 500 });
  return NextResponse.json({ code, expiresAt, uses: 1 });
}
