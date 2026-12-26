-- 010: nadie puede leer el teléfono de otra persona desde la tabla de perfiles.
-- La app los pide con telefonos_visibles() (migración 009).
-- Pegar completo en el SQL Editor de Supabase. Se puede ejecutar más de una vez.
-- Ejecutarla DESPUÉS de publicar la versión de la app que trae la 009: la anterior
-- lee la tabla completa y dejaría de cargar el perfil.
-- Una columna nueva en "profiles" necesita su propio "grant select (columna)", o repetir esta migración.

revoke select on public.profiles from public, anon, authenticated;

do $$
declare
  columnas text;
begin
  select string_agg(quote_ident(column_name), ', ') into columnas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name <> 'phone';
  revoke select (phone) on public.profiles from public, anon, authenticated;
  execute format('grant select (%s) on public.profiles to authenticated', columnas);
end $$;

notify pgrst, 'reload schema';
