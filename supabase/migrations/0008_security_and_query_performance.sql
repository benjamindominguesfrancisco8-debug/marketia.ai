-- MARKETIA.AI — tighten exposed-table privileges and address verified FK index warnings.
-- RLS remains the row-level boundary; these grants remove unrelated table capabilities.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE REFERENCES, TRIGGER, TRUNCATE ON ALL TABLES IN SCHEMA public FROM authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE REFERENCES, TRIGGER, TRUNCATE ON TABLES FROM authenticated;

-- Cover foreign keys reported by the Supabase performance advisor.
CREATE INDEX IF NOT EXISTS ai_conversations_created_by_idx
  ON public.ai_conversations(created_by);
CREATE INDEX IF NOT EXISTS ai_messages_created_by_idx
  ON public.ai_messages(created_by);
CREATE INDEX IF NOT EXISTS ai_messages_organization_id_idx
  ON public.ai_messages(organization_id);
CREATE INDEX IF NOT EXISTS audit_logs_actor_user_id_idx
  ON public.audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS business_profiles_created_by_idx
  ON public.business_profiles(created_by);
CREATE INDEX IF NOT EXISTS organization_invitations_invited_by_idx
  ON public.organization_invitations(invited_by);
CREATE INDEX IF NOT EXISTS organizations_created_by_idx
  ON public.organizations(created_by);
CREATE INDEX IF NOT EXISTS role_permissions_permission_key_idx
  ON public.role_permissions(permission_key);

-- Merge the two SELECT policies into one equivalent predicate to avoid duplicate permissive policies.
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Organization members can view teammate profiles" ON public.profiles;
CREATE POLICY "Users can view own or teammate profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.organization_members mine
      JOIN public.organization_members theirs
        ON theirs.organization_id = mine.organization_id
      WHERE mine.user_id = (SELECT auth.uid())
        AND theirs.user_id = profiles.id
        AND public.has_org_permission(mine.organization_id, 'members.view')
    )
  );

-- ai_rate_limits intentionally has no client policy: only its authenticated,
-- SECURITY DEFINER rate-limit function may read or mutate it.
