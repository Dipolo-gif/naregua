-- Barbearia de demonstração: Dom Vito, 3 barbeiros, agenda com histórico e futuro.
-- Opcional. Só rode em projeto de teste: ele cria um usuário em auth.users.

do $seed$
declare
  v_uid uuid := gen_random_uuid();
  v_shop uuid; v_vitor uuid; v_rafa uuid; v_duda uuid;
  v_corte uuid; v_barba uuid; v_combo uuid; v_pezinho uuid; v_plat uuid; v_pig uuid; v_hidra uuid;
  v_tz text := 'America/Sao_Paulo';
  v_names text[] := array['Gabriel Medeiros','Rodrigo Santoro','Bruno Alcantara','Felipe Rocha',
    'Leandro Viana','Thiago Bastos','Caio Ferraz','Wesley Nunes','Diego Aragão','Murilo Prates',
    'Igor Sampaio','Vinicius Toledo','Otávio Bandeira','Renan Pacheco','Douglas Freire',
    'Alan Cordeiro','Kaique Moreno','Samuel Bittencourt','Éder Marinho','Nicolas Rangel',
    'Jonas Vilela','Heitor Camargo','Márcio Tavares','Pedro Henrique Salles'];
  v_ids uuid[] := '{}'; v_cid uuid;
  i int; d int; wd int; g numeric; v_gap int;
  v_day date; v_pro record; v_svc record;
  v_cursor timestamptz; v_end timestamptz; v_status booking_status;
begin
  perform setseed(0.4242);

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
    'demo@naregua.app', extensions.crypt('naregua2026', extensions.gen_salt('bf')), now(),
    now() - interval '90 days', now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Vitor Salgado"}'::jsonb, '', '', '', ''
  );
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_uid::text, v_uid,
    json_build_object('sub', v_uid::text, 'email', 'demo@naregua.app', 'email_verified', true)::jsonb,
    'email', now(), now() - interval '90 days', now());

  insert into public.shops (owner_id, name, slug, tagline, about, phone, whatsapp, instagram,
    address, city, accent, slot_step_min, min_notice_min, max_advance_days, auto_confirm,
    cancel_window_min, created_at)
  values (v_uid, 'Barbearia Dom Vito', 'domvito', 'Corte na régua desde 2014',
    'Três cadeiras, café passado na hora e barbeiro que lembra do seu corte. Sem fila, sem "chega e espera": você marca, aparece e senta.',
    '(11) 3255-0140', '5511987654321', 'barbeariadomvito',
    'Rua Augusta, 2418 - Jardins, São Paulo - SP', 'São Paulo',
    '#E0A33E', 15, 45, 45, false, 120, now() - interval '90 days')
  returning id into v_shop;

  insert into public.professionals (shop_id, name, nickname, headline, color, commission_pct, sort_order)
  values (v_shop, 'Vitor Salgado', 'Dom Vito', 'Mestre barbeiro. Degradê, navalha e barba clássica.', '#E0A33E', 60, 1)
  returning id into v_vitor;
  insert into public.professionals (shop_id, name, nickname, headline, color, commission_pct, sort_order)
  values (v_shop, 'Rafael Kimura', 'Kimura', 'Barboterapia, toalha quente e corte social.', '#5EC8C0', 50, 2)
  returning id into v_rafa;
  insert into public.professionals (shop_id, name, nickname, headline, color, commission_pct, sort_order)
  values (v_shop, 'Eduarda Prado', 'Duda', 'Freestyle, texturização e coloração masculina.', '#B58BE8', 50, 3)
  returning id into v_duda;

  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Corte na régua', 'Máquina e tesoura, degradê fechado, lavagem e finalização.', 5500, 45, 5, 1) returning id into v_corte;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Barba com toalha quente', 'Navalhete descartável, óleo pré-barba, toalha quente e balm.', 4500, 35, 5, 2) returning id into v_barba;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Corte + Barba', 'O combo completo, com massagem facial no fim.', 9000, 75, 5, 3) returning id into v_combo;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Pezinho e acabamento', 'Contorno da nuca e das laterais entre um corte e outro.', 2500, 15, 0, 4) returning id into v_pezinho;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Platinado', 'Descoloração completa com matização e tratamento.', 18000, 120, 10, 5) returning id into v_plat;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Pigmentação de barba', 'Camuflagem de falhas e realce do contorno.', 4500, 30, 5, 6) returning id into v_pig;
  insert into public.services (shop_id, name, description, price_cents, duration_min, buffer_min, sort_order)
  values (v_shop, 'Hidratação capilar', 'Máscara nutritiva, anti-frizz e couro cabeludo.', 4000, 30, 0, 7) returning id into v_hidra;

  insert into public.professional_services (professional_id, service_id)
  select v_vitor, id from public.services where shop_id = v_shop and id in (v_corte, v_barba, v_combo, v_pezinho, v_pig);
  insert into public.professional_services (professional_id, service_id)
  select v_rafa, id from public.services where shop_id = v_shop and id in (v_corte, v_barba, v_combo, v_pezinho, v_hidra, v_pig);
  insert into public.professional_services (professional_id, service_id)
  select v_duda, id from public.services where shop_id = v_shop and id in (v_corte, v_combo, v_plat, v_hidra, v_pezinho);

  -- Vitor: dois blocos por dia (o vão entre eles é o almoço)
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  select v_shop, v_vitor, w, 540, 780 from unnest(array[1,2,3,4,5,6]) w;
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  select v_shop, v_vitor, w, 840, 1140 from unnest(array[1,2,3,4,5,6]) w;
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  values (v_shop, v_vitor, 0, 540, 840);

  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  select v_shop, v_rafa, w, 600, 870 from unnest(array[1,2,3,4,5]) w;
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  select v_shop, v_rafa, w, 930, 1200 from unnest(array[1,2,3,4,5]) w;
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  values (v_shop, v_rafa, 6, 540, 1020);

  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  select v_shop, v_duda, w, 720, 1260 from unnest(array[3,4,5,6]) w;
  insert into public.work_shifts (shop_id, professional_id, weekday, starts_min, ends_min)
  values (v_shop, v_duda, 0, 600, 960);

  for i in 1 .. array_length(v_names, 1) loop
    insert into public.clients (shop_id, name, phone, created_at)
    values (v_shop, v_names[i], '119' || lpad((10000000 + i * 371)::text, 8, '0'),
      now() - make_interval(days => (90 - i * 3)))
    returning id into v_cid;
    v_ids := v_ids || v_cid;
  end loop;

  update public.clients set tags = array['vip'],
    notes = 'Degradê na zero, navalhado nas laterais. Não gosta de máquina no topo.'
    where id = v_ids[1];
  update public.clients set notes = 'Sempre pede toalha quente extra.' where id = v_ids[2];
  update public.clients set tags = array['atencao'],
    notes = 'Já furou duas vezes. Confirmar sempre na véspera.' where id = v_ids[5];

  -- Agenda: passado denso (histórico do caixa), futuro com buracos de verdade
  for d in -28 .. 14 loop
    v_day := ((now() at time zone v_tz)::date + d);
    wd := extract(dow from v_day)::int;

    for v_pro in
      select w.professional_id as pid, w.starts_min, w.ends_min
      from public.work_shifts w
      where w.shop_id = v_shop and w.weekday = wd
      order by w.professional_id, w.starts_min
    loop
      v_cursor := (v_day + make_interval(mins => v_pro.starts_min)) at time zone v_tz;
      v_end := (v_day + make_interval(mins => v_pro.ends_min)) at time zone v_tz;

      while v_cursor < v_end loop
        select s.id, s.duration_min, s.buffer_min, s.price_cents into v_svc
        from public.services s
        join public.professional_services ps on ps.service_id = s.id and ps.professional_id = v_pro.pid
        where s.shop_id = v_shop
        order by random() * (case when s.price_cents > 10000 then 0.25 else 1 end) desc
        limit 1;
        exit when v_svc.id is null;
        exit when v_cursor + make_interval(mins => v_svc.duration_min + v_svc.buffer_min) > v_end;

        g := random();
        if v_cursor < now() then
          v_status := case when g < 0.86 then 'concluido' when g < 0.93 then 'faltou' else 'cancelado' end;
        else
          v_status := case when g < 0.62 then 'confirmado' else 'pendente' end;
        end if;

        begin
          insert into public.bookings (shop_id, professional_id, service_id, client_id, code,
            starts_at, ends_at, price_cents, status, source, created_at, notes)
          values (v_shop, v_pro.pid, v_svc.id,
            v_ids[1 + floor(random() * array_length(v_ids, 1))::int],
            'NR' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5)),
            v_cursor, v_cursor + make_interval(mins => v_svc.duration_min + v_svc.buffer_min),
            v_svc.price_cents, v_status,
            case when random() < 0.68 then 'online' else 'balcao' end,
            v_cursor - make_interval(days => 1 + floor(random() * 6)::int),
            case when random() < 0.18 then (array['Degradê na zero','Vou de terno depois, capricha',
              'Primeira vez aqui','Deixa o topo mais comprido','Barba bem alinhada, sem tirar o volume'
            ])[1 + floor(random() * 5)::int] else null end);
        exception when others then null;
        end;

        v_cursor := v_cursor + make_interval(mins => v_svc.duration_min + v_svc.buffer_min);

        -- no futuro, deixa vãos grandes: é onde o cliente consegue marcar
        if v_cursor > now() then
          g := random();
          v_gap := case
            when g < 0.46 then 0
            when g < 0.72 then 45 + (floor(random() * 3)::int) * 15
            when g < 0.89 then 90 + (floor(random() * 3)::int) * 15
            else 150 + (floor(random() * 5)::int) * 15
          end;
          v_cursor := v_cursor + make_interval(mins => v_gap);
        elsif random() < 0.24 then
          v_cursor := v_cursor + interval '15 minutes';
        end if;
      end loop;
    end loop;
  end loop;

  insert into public.time_off (shop_id, professional_id, starts_at, ends_at, reason)
  values (v_shop, v_duda,
    (((now() at time zone v_tz)::date + 5) + make_interval(mins => 720)) at time zone v_tz,
    (((now() at time zone v_tz)::date + 6) + make_interval(mins => 1260)) at time zone v_tz,
    'Workshop de coloração masculina');

  insert into public.waitlist (shop_id, client_id, service_id, professional_id, window_from, window_to, note)
  values
    (v_shop, v_ids[3], v_combo, v_vitor, (now() at time zone v_tz)::date, (now() at time zone v_tz)::date + 3, 'Aceita qualquer horário depois das 17h'),
    (v_shop, v_ids[7], v_corte, null, (now() at time zone v_tz)::date, (now() at time zone v_tz)::date + 1, 'Casamento no sábado, precisa encaixar'),
    (v_shop, v_ids[12], v_plat, v_duda, (now() at time zone v_tz)::date + 2, (now() at time zone v_tz)::date + 9, null);

  -- alguns clientes somem de vez: alimenta a aba "Sumiram"
  delete from public.bookings
   where shop_id = v_shop and client_id = any(v_ids[5:9]) and starts_at > now() - interval '50 days';

  update public.clients c set
    visits = coalesce(st.visits, 0), spent_cents = coalesce(st.spent, 0),
    no_shows = coalesce(st.faltas, 0), last_visit_at = st.last
  from (
    select cl.id as client_id,
      count(b.id) filter (where b.status = 'concluido')::int as visits,
      coalesce(sum(b.price_cents) filter (where b.status = 'concluido'), 0)::int as spent,
      count(b.id) filter (where b.status = 'faltou')::int as faltas,
      max(b.starts_at) filter (where b.status = 'concluido') as last
    from public.clients cl
    left join public.bookings b on b.client_id = cl.id
    where cl.shop_id = v_shop group by cl.id
  ) st
  where c.id = st.client_id;
end
$seed$;
