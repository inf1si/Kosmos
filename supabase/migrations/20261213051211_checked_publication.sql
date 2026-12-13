begin;

-- Keep the existing edition builder (including its private-reference filter) callable only by the owner.
revoke execute on function public.publish_work(uuid,uuid,uuid[]) from public,anon,authenticated;

create function public.publish_work(p_id uuid,p_work_id uuid,p_scene_ids uuid[],p_expected_version bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  current_row public.workspaces;
  selected_count integer;
begin
  select * into current_row from public.workspaces
    where id=p_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Author access required'; end if;
  if current_row.version is distinct from p_expected_version then
    raise exception 'Workspace changed' using errcode='40001';
  end if;

  select count(distinct d->>'id') into selected_count
    from jsonb_array_elements(current_row.payload->'works') as works(w)
    cross join lateral jsonb_array_elements(w->'documents') as documents(d)
    where w->>'id'=p_work_id::text and d->>'kind'='scene' and (d->>'id')::uuid=any(p_scene_ids);
  if selected_count=0 or selected_count is distinct from cardinality(p_scene_ids) then
    raise exception 'Invalid scene selection';
  end if;

  return public.publish_work(p_id,p_work_id,p_scene_ids);
end $$;

revoke all on function public.publish_work(uuid,uuid,uuid[],bigint) from public,anon;
grant execute on function public.publish_work(uuid,uuid,uuid[],bigint) to authenticated;
commit;
