REVOKE ALL ON FUNCTION public.consume_credit(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.restore_credit(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_credit(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_credit(uuid, integer) TO service_role;