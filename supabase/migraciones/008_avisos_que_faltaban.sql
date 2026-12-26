-- 008: avisa siempre que alguien sale de un partido, y al recinto cuando recibe o
-- pierde una reserva. Necesita la 007.
-- Pegar completo en el SQL Editor de Supabase. Se puede ejecutar más de una vez.

alter table public.avisos drop constraint if exists avisos_tipo_check;
alter table public.avisos add constraint avisos_tipo_check check (tipo in
  ('cambio', 'cancelado', 'cupo', 'falta', 'recordatorio', 'repetir', 'reserva_si', 'reserva_no',
   'salio', 'solicitud', 'reserva_cancelada'));

-- Para la campana, que muestra también los avisos ya leídos.
create index if not exists avisos_por_persona on public.avisos (user_id, created_at desc);

-- Igual que en la 007, pero quien organiza se entera siempre que alguien sale.
create or replace function public.avanzar_lista(p_partido uuid, p_salio uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  partido public.matches;
  inicio timestamptz;
  inscritos integer;
  libres integer;
  siguiente uuid;
  entro text;
  salio text;
begin
  select * into partido from public.matches where id = p_partido for update;
  if not found or partido.cancelled_at is not null then return; end if;
  inicio := public.comienzo(partido.match_date, partido.start_time);
  if inicio <= now() then return; end if;

  loop
    select count(*) into inscritos from public.match_participants where match_id = p_partido;
    exit when inscritos >= partido.max_players;
    select user_id into siguiente from public.lista_espera
     where match_id = p_partido order by id limit 1;
    exit when not found;

    delete from public.lista_espera where match_id = p_partido and user_id = siguiente;
    insert into public.match_participants (match_id, user_id, status, team)
    values (p_partido, siguiente, 'joined', 'Sin equipo')
    on conflict (match_id, user_id) do nothing;
    insert into public.avisos (user_id, match_id, tipo, texto, vence_at)
    values (siguiente, p_partido, 'cupo',
      format('¡Entraste! Se liberó un cupo en el partido de %s del %s. Si no puedes ir, sal del partido.',
        partido.sport, to_char(inicio at time zone 'America/Santiago', 'DD/MM "a las" HH24:MI')), inicio);
    select nullif(trim(full_name), '') into entro from public.profiles where id = siguiente;
    entro := coalesce(entro, 'otro jugador');
  end loop;

  if p_salio is null or p_salio = partido.creator_id then return; end if;
  select nullif(trim(full_name), '') into salio from public.profiles where id = p_salio;
  salio := coalesce(salio, 'Un jugador');

  -- Quien entra y sale varias veces seguidas no llena de avisos a quien organiza.
  if exists (select 1 from public.avisos
              where user_id = partido.creator_id and match_id = p_partido and tipo = 'salio'
                and starts_with(texto, salio || ' salió') and created_at > now() - interval '10 minutes') then
    return;
  end if;

  libres := partido.max_players - inscritos;
  insert into public.avisos (user_id, match_id, tipo, texto, vence_at)
  values (partido.creator_id, p_partido, 'salio',
    format('%s salió de tu partido de %s del %s. %s', salio, partido.sport,
      to_char(inicio at time zone 'America/Santiago', 'DD/MM "a las" HH24:MI'),
      case when entro is not null then format('Entró %s desde la lista de espera.', entro)
           when libres = 1 then 'Falta 1 jugador.'
           else format('Faltan %s jugadores.', libres) end), inicio);
end;
$$;
revoke all on function public.avanzar_lista(uuid, uuid) from public, anon, authenticated;

-- Solicitud nueva: avisa al recinto.
create or replace function public.al_pedir_reserva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.avisos (user_id, booking_id, tipo, texto, vence_at)
  select d.id, new.id, 'solicitud',
         format('%s quiere reservar %s el %s.', coalesce(nullif(trim(p.full_name), ''), 'Un jugador'), c.name,
           to_char(new.booking_date::date + new.start_time::time, 'DD/MM "a las" HH24:MI')),
         public.comienzo(new.booking_date::date, new.start_time::time)
    from public.courts c
    join public.venues v on v.id = c.venue_id
    join public.profiles d on d.id = v.owner_id
    left join public.profiles p on p.id = new.user_id
   where c.id = new.court_id and d.id is distinct from new.user_id;
  return null;
end;
$$;
revoke all on function public.al_pedir_reserva() from public, anon, authenticated;

drop trigger if exists al_pedir_reserva on public.bookings;
create trigger al_pedir_reserva after insert on public.bookings
  for each row when (new.status = 'pending') execute function public.al_pedir_reserva();

-- Igual que en la 007, y además avisa al recinto si le cancelan una reserva aprobada.
create or replace function public.al_responder_reserva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cancha text;
  recinto text;
  dueno uuid;
  cuando text := to_char(new.booking_date::date + new.start_time::time, 'DD/MM "a las" HH24:MI');
begin
  if new.status = old.status or new.status not in ('confirmed', 'rejected') then return null; end if;

  -- Ya no hay nada que responder.
  update public.avisos set read_at = now()
   where booking_id = new.id and tipo = 'solicitud' and read_at is null;

  select c.name, v.name, v.owner_id into cancha, recinto, dueno
    from public.courts c join public.venues v on v.id = c.venue_id where c.id = new.court_id;

  -- cancelled_at indica que la canceló la propia persona.
  if new.cancelled_at is not null then
    if old.status = 'confirmed' then
      insert into public.avisos (user_id, booking_id, tipo, texto, vence_at)
      select d.id, new.id, 'reserva_cancelada',
             format('%s canceló su reserva en %s del %s. La hora quedó libre.',
               coalesce((select nullif(trim(full_name), '') from public.profiles where id = new.user_id), 'Un jugador'),
               cancha, cuando),
             public.comienzo(new.booking_date::date, new.start_time::time)
        from public.profiles d where d.id = dueno and d.id is distinct from new.user_id;
    end if;
    return null;
  end if;
  if new.user_id is not distinct from auth.uid() then return null; end if;

  insert into public.avisos (user_id, booking_id, tipo, texto, vence_at)
  select p.id, new.id,
         case new.status when 'confirmed' then 'reserva_si' else 'reserva_no' end,
         case new.status when 'confirmed' then format('Aprobaron tu reserva en %s para el %s.', concat_ws(', ', cancha, recinto), cuando)
                         else format('No aprobaron tu reserva en %s para el %s. Prueba con otra hora.', concat_ws(', ', cancha, recinto), cuando) end,
         public.comienzo(new.booking_date::date, new.start_time::time)
    from public.profiles p where p.id = new.user_id;
  return null;
end;
$$;
revoke all on function public.al_responder_reserva() from public, anon, authenticated;

-- Igual que en la 007, con la pantalla que abre cada aviso nuevo.
create or replace function public.tomar_avisos_por_enviar()
returns table (endpoint text, p256dh text, auth text, tipo text, texto text, ruta text, vence_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  with tomados as (
    update public.avisos a set enviado_at = now()
     where a.id in (select id from public.avisos
                     where enviado_at is null
                     order by created_at limit 200 for update skip locked)
    returning a.*
  )
  select d.endpoint, d.p256dh, d.auth, t.tipo, t.texto,
         case when t.match_id is not null then '/partido/' || t.match_id
              when t.tipo = 'solicitud' then '/solicitudes'
              when t.tipo = 'reserva_cancelada' then '/agenda'
              when t.tipo = 'reserva_no' then '/reservas'
              else '/reserva/' || t.booking_id end,
         t.vence_at
    from tomados t
    join public.dispositivos d on d.user_id = t.user_id
   where t.read_at is null
     and t.created_at > now() - interval '1 day'
     and (t.vence_at is null or t.vence_at > now())
$$;
revoke all on function public.tomar_avisos_por_enviar() from public, anon, authenticated;
grant execute on function public.tomar_avisos_por_enviar() to service_role;

notify pgrst, 'reload schema';
