"use server";

import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function createInvitationAction(formData: FormData) {
  await requireAuthenticatedUser();
  const organizationId = String(formData.get("organizationId") || "");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const role = String(formData.get("role") || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["admin", "manager", "collaborator"].includes(role)) {
    redirect("/team?error=invalid");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_team_invitation", {
    p_organization_id: organizationId,
    p_email: email,
    p_role: role,
  });
  if (error || typeof data !== "string") redirect("/team?error=invite");
  redirect("/team?token=" + encodeURIComponent(data));
}

export async function updateMemberRoleAction(formData: FormData) {
  await requireAuthenticatedUser();
  const organizationId = String(formData.get("organizationId") || "");
  const memberUserId = String(formData.get("memberUserId") || "");
  const role = String(formData.get("role") || "");
  if (!organizationId || !memberUserId || !["admin", "manager", "collaborator"].includes(role)) {
    redirect("/team?error=invalid");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_team_member_role", {
    p_organization_id: organizationId,
    p_member_user_id: memberUserId,
    p_new_role: role,
  });
  redirect(error ? "/team?error=role" : "/team?updated=1");
}

export async function removeMemberAction(formData: FormData) {
  await requireAuthenticatedUser();
  const organizationId = String(formData.get("organizationId") || "");
  const memberUserId = String(formData.get("memberUserId") || "");
  if (!organizationId || !memberUserId) redirect("/team?error=invalid");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_team_member", {
    p_organization_id: organizationId,
    p_member_user_id: memberUserId,
  });
  redirect(error ? "/team?error=remove" : "/team?removed=1");
}

export async function acceptInvitationAction(formData: FormData) {
  await requireAuthenticatedUser();
  const token = String(formData.get("token") || "");
  if (token.length !== 64) redirect("/dashboard?invite_error=invalid");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_team_invitation", { p_token: token });
  redirect(error ? "/dashboard?invite_error=accept" : "/dashboard?joined=1");
}
