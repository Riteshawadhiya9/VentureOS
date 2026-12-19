-- Synthetic fixtures only. All changes are rolled back.
begin;
create temporary table photo_results (name text primary key, passed boolean not null);
create function pg_temp.check_photo(p_name text, p_ok boolean) returns void
language plpgsql as $$
begin
  insert into photo_results values (p_name, coalesce(p_ok, false));
end $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('19000000-0000-4000-8000-000000000001','photo-owner@example.invalid',now()),
 ('19000000-0000-4000-8000-000000000002','photo-other@example.invalid',now());
update public.profiles set onboarding_status='complete'
where user_id in ('19000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000002');
insert into private.phase15_upload_reservations(bucket,object_name,user_id,state) values
 ('avatars','19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000011.png','19000000-0000-4000-8000-000000000001','ready'),
 ('avatars','19000000-0000-4000-8000-000000000002/19000000-0000-4000-8000-000000000012.png','19000000-0000-4000-8000-000000000002','ready'),
 ('avatars','19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000013.png','19000000-0000-4000-8000-000000000001','reserved'),
 ('avatars','19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000014.png','19000000-0000-4000-8000-000000000001','ready');
insert into storage.objects(bucket_id,name) select bucket,object_name
from private.phase15_upload_reservations where bucket='avatars' and user_id in
 ('19000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000002')
 and object_name not like '%014.png';
do $$
declare p text; denied boolean;
begin
  foreach p in array array[
   '19000000-0000-4000-8000-000000000002/19000000-0000-4000-8000-000000000012.png',
   '19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000013.png',
   '19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000014.png',
   'https://example.invalid/photo.png'
  ] loop
    denied := false;
    begin
      update public.profiles set avatar_path=p where user_id='19000000-0000-4000-8000-000000000001';
    exception when insufficient_privilege then denied := true;
    end;
    perform pg_temp.check_photo('reject '||p, denied);
  end loop;
end $$;
select pg_temp.check_photo('API cannot execute guard directly',
  not has_function_privilege('authenticated','private.phase19_guard_avatar_reference()','EXECUTE')
  and not has_function_privilege('anon','private.phase19_guard_avatar_reference()','EXECUTE'));
update public.profiles set avatar_path='19000000-0000-4000-8000-000000000001/19000000-0000-4000-8000-000000000011.png'
where user_id='19000000-0000-4000-8000-000000000001';
select pg_temp.check_photo('completed owner upload accepted', exists(select 1 from public.profiles
 where user_id='19000000-0000-4000-8000-000000000001' and avatar_path like '%011.png'));
update public.profiles set avatar_path=null where user_id='19000000-0000-4000-8000-000000000001';
select pg_temp.check_photo('photo removal accepted', exists(select 1 from public.profiles
 where user_id='19000000-0000-4000-8000-000000000001' and avatar_path is null));
select pg_temp.check_photo('direct uploads remain restricted', exists(select 1 from pg_policies
 where schemaname='storage' and tablename='objects' and policyname='phase15_no_insert' and permissive='RESTRICTIVE'));
select pg_temp.check_photo('avatar bucket size limited', exists(select 1 from storage.buckets
 where id='avatars' and file_size_limit <= 1048576));
grant insert on photo_results to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
do $$
declare affected integer; denied boolean := false;
begin
  update public.profiles set avatar_path=null where user_id='19000000-0000-4000-8000-000000000002';
  get diagnostics affected = row_count;
  perform pg_temp.check_photo('cannot update another profile', affected=0);
  begin
    insert into storage.objects(bucket_id,name) values ('avatars','19000000-0000-4000-8000-000000000001/bypass.png');
  exception when insufficient_privilege then denied := true;
  end;
  perform pg_temp.check_photo('direct storage upload denied',denied);
end $$;
reset role;
select name,passed from photo_results order by name;
rollback;
