-- 009: eliminar la propia cuenta, y teléfonos solo para quien los necesita. Necesita la 008.
-- Pegar completo en el SQL Editor de Supabase. Se puede ejecutar más de una vez.
-- Ejecutarla ANTES de publicar la versión de la app que la usa.

-- 1) Teléfonos que la persona puede ver: el suyo y, si administra un recinto, los de
--    quienes tienen reservas en él (mismos días que muestra la agenda).
create or replace function public.telefonos_visibles()
returns table (id uuid, phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.phone::text
    from public.profiles p
   where p.id = auth.uid()
      or exists (
        select 1
          from public.bookings b
          join public.courts c on c.id = b.court_id
          join public.venues v on v.id = c.venue_id
         where b.user_id = p.id
           and v.owner_id = auth.uid()
           and b.status in ('pending', 'confirmed')
           and b.booking_date::date >= (now() at time zone 'America/Santiago')::date - 36
      )
$$;
revoke all on function public.telefonos_visibles() from public, anon;
grant execute on function public.telefonos_visibles() to authenticated;

-- 2) Eliminar la cuenta. Se borran los datos personales y lo pendiente se cancela avisando
--    a los demás. Los partidos ya jugados quedan, a nombre de "Jugador eliminado": también
--    son el historial de quienes jugaron. Si algo falla, no se borra nada.
create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo constant uuid := auth.uid();
  anonimo constant text := 'Jugador eliminado';
  nombre text;
  partido uuid;
begin
  if yo is null then raise exception 'Inicia sesión para eliminar tu cuenta.'; end if;
  select nullif(trim(full_name), '') into nombre from public.profiles where id = yo for update;

  for partido in
    select m.id from public.matches m
     where m.creator_id = yo and m.cancelled_at is null
       and public.comienzo(m.match_date::date, m.start_time::time) > now()
  loop
    perform public.cancelar_partido(partido);
  end loop;

  -- Primero el nombre: los avisos que se generan más abajo ya no lo llevan.
  update public.profiles
     set full_name = anonimo, phone = '', city = '', niveles = '{}', avisar_faltan = false
   where id = yo;
  if nombre is not null then
    update public.avisos
       set texto = replace(texto, nombre, anonimo)
     where tipo in ('salio', 'solicitud', 'reserva_cancelada')
       and (starts_with(texto, nombre || ' ') or strpos(texto, 'Entró ' || nombre || ' desde') > 0);
  end if;
  update public.matches set description = '' where creator_id = yo;

  -- Lo que tenía pendiente como jugador. Al salir de un partido avanza la lista de espera.
  delete from public.lista_espera where user_id = yo;
  delete from public.match_participants mp
   using public.matches m
   where m.id = mp.match_id and mp.user_id = yo
     and public.comienzo(m.match_date::date, m.start_time::time) > now();
  delete from public.booking_players bp
   using public.bookings b
   where b.id = bp.booking_id and bp.user_id = yo
     and public.comienzo(b.booking_date::date, b.start_time::time) > now();
  update public.bookings
     set status = 'rejected', cancelled_at = now()
   where user_id = yo and status in ('pending', 'confirmed')
     and public.comienzo(booking_date::date, start_time::time) > now();

  -- Su recinto: deja de recibir reservas y se avisa a quienes tenían una por jugar.
  update public.bookings b
     set status = 'rejected'
    from public.courts c
    join public.venues v on v.id = c.venue_id
   where c.id = b.court_id and v.owner_id = yo and b.status in ('pending', 'confirmed')
     and public.comienzo(b.booking_date::date, b.start_time::time) > now();
  update public.courts c set is_active = false
    from public.venues v where v.id = c.venue_id and v.owner_id = yo;
  update public.venues
     set name = 'Recinto cerrado', address = '', phone = '', description = '', lat = null, lng = null
   where owner_id = yo;
  begin
    update public.venues set status = 'inactive' where owner_id = yo;
  exception when check_violation or invalid_text_representation then
    null; -- la tabla no admite ese estado: queda sin datos ni canchas
  end;

  delete from public.dispositivos where user_id = yo;
  delete from public.avisos where user_id = yo;

  -- La cuenta de acceso: igual que el borrado "suave" de Supabase. El correo queda libre
  -- y se cierran las sesiones de todos sus teléfonos.
  delete from auth.identities where user_id = yo;
  delete from auth.sessions where user_id = yo;
  delete from auth.one_time_tokens where user_id = yo;
  update auth.users
     set email = null, phone = null, encrypted_password = '',
         raw_user_meta_data = '{}', raw_app_meta_data = '{}',
         email_change = '', phone_change = '',
         confirmation_token = '', recovery_token = '',
         email_change_token_new = '', email_change_token_current = '',
         deleted_at = now()
   where id = yo;
end;
$$;
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;

notify pgrst, 'reload schema';
