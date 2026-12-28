-- Grant only the read privileges required by the onboarding and dashboard flow.
-- RLS policies continue to restrict each authenticated user to their own organization.
grant select on table public.organization_members to authenticated;
grant select on table public.organizations to authenticated;
grant select on table public.business_profiles to authenticated;
