-- O trigger de registo não deve poder ser invocado pela API REST.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
