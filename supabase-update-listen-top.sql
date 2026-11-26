-- =====================================================================
--  퀸장그루터기 · 2026-11-26 자동 청음회 곡 고르기 바꾸기 (supabase-update-explore.sql 다음에 한 번 실행)
--  최신 5곡 → 추천 찬양 ❤️ 순위(이번 주 → 전체) 위에서부터 30분 안팎 4~5곡. 여러 번 실행해도 안전해요.
-- =====================================================================
-- 화면이 들어올 때마다 불러요. 그날(뉴욕)이 청음회 요일이면, 아직 없을 때만 한 번 만들어요.
-- 2026-11-26: 곡 = 추천 찬양 ❤️ 순위 (이번 주 ❤️ 많은 순 → 전체 ❤️ 많은 순 → 최신 순) 중 유튜브 링크·길이가 있는 곡으로
--   위에서부터 담되 전체가 30분 안팎(32분 이하)이 되게, 4~5곡 (긴 곡이라 넘치면 건너뛰고 다음 곡)
create or replace function public.listen_auto_ensure()
returns bigint language plpgsql security definer set search_path = public as $$
declare a listen_auto; v_ny timestamp := now() at time zone 'America/New_York'; v_day date; v_start timestamptz;
        v_songs jsonb := '[]'::jsonb; v_sec int := 0; r record; v_id bigint; v_cnt int := 0;
begin
  select * into a from listen_auto where id = 1;
  if a is null or not a.on_ then return null; end if;
  if extract(dow from v_ny)::int <> a.dow then return null; end if;
  v_day := v_ny::date;
  if exists (select 1 from listen_events where auto_day = v_day) then return null; end if;
  v_start := (v_day + make_time(a.hh, a.mm, 0)) at time zone 'America/New_York';
  if v_start < now() - interval '20 minutes' then return null; end if;   -- 이미 지난 시간이면 이번 주는 건너뛰어요
  for r in (select s.id, s.title, s.artist, s.link, s.secs,
                   (select count(*) from song_rec_marks m where m.rid = s.id and m.kind = 'like' and m.at > now() - interval '7 days') as wk
              from song_recs s
             where not s.hidden and s.link <> '' and coalesce(s.secs, 0) between 20 and 1200
             order by wk desc, s.like_count desc, s.created_at desc limit 30) loop
    exit when v_cnt >= 5 or (v_cnt >= 4 and v_sec >= 25 * 60);
    if v_sec + r.secs > 32 * 60 then continue; end if;   -- 30분 안팎으로
    v_songs := v_songs || jsonb_build_array(jsonb_build_object('v', right(r.link, 11), 't', left(r.title || case when r.artist <> '' then ' · ' || r.artist else '' end, 60), 's', r.secs));
    v_sec := v_sec + r.secs; v_cnt := v_cnt + 1;
  end loop;
  if v_cnt = 0 then return null; end if;
  begin
    insert into listen_events (token, host, title, descr, starts_at, ends_at, songs, auto_day)
      values ('auto-weekly', '그루터기', '이번 주 추천 찬양 TOP 청음회', '찬양팀 방 추천 찬양 ❤️ 순위 위에서부터 30분 정도 함께 들어요 🎶', v_start, v_start + make_interval(secs => v_sec), v_songs, v_day)
      returning id into v_id;
  exception when unique_violation then return null; end;
  return v_id;
end; $$;

revoke all on function public.listen_auto_ensure() from public;
grant execute on function public.listen_auto_ensure() to anon, authenticated;
notify pgrst, 'reload schema';
