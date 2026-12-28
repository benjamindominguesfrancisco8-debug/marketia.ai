-- MARKETIA.AI — grants required by the authenticated AI chat routes.
GRANT SELECT, INSERT, UPDATE ON TABLE public.ai_conversations TO authenticated;
GRANT SELECT, INSERT ON TABLE public.ai_messages TO authenticated;
