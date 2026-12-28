import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const schema = z.object({ organizationId: z.string().uuid(), code: z.string().trim().regex(/^MKT-[A-F0-9]{36}$/i) });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe um código válido." }, { status: 400 });
  const codeHash = createHash("sha256").update(parsed.data.code.toUpperCase()).digest("hex");
  const { data, error } = await supabase.rpc("redeem_developer_access_code", {
    p_code_hash: codeHash, p_organization_id: parsed.data.organizationId,
  });
  if (error) return NextResponse.json({ error: "Código inválido, expirado, já utilizado ou sem permissão para esta organização." }, { status: 400 });
  return NextResponse.json({ success: true, data });
}
