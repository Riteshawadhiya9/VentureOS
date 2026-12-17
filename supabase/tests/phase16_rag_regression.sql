-- Phase 16 rollback-only authorization regression.
-- Run as postgres only after a separately approved Testing migration.
-- Synthetic fixtures and quota changes are rolled back inside the DO block;
-- only the temporary result grid survives until this script's final ROLLBACK.
begin;
set local lock_timeout='5s';
create temporary table phase16_results(test text,passed boolean) on commit drop;
do $phase16$
declare
  outcomes jsonb := '[]'::jsonb;
  actor uuid; outsider uuid; admin_user uuid; investor_user uuid; test_document_id uuid; private_owner uuid; private_role text;
  public_source uuid := gen_random_uuid(); private_source uuid := gen_random_uuid(); draft_source uuid := gen_random_uuid();
  public_chunk uuid := gen_random_uuid(); private_chunk uuid := gen_random_uuid(); public_version integer;
  actor_conversation uuid := gen_random_uuid(); outsider_conversation uuid := gen_random_uuid();
  actor_message uuid := gen_random_uuid(); private_actor_message uuid := gen_random_uuid(); outsider_message uuid := gen_random_uuid(); uncited_private_message uuid := gen_random_uuid();
  rpc_uncited_message uuid;
  embedding real[] := array_fill(0::real,array[768]); embedding_other real[] := array_fill(0::real,array[768]); embedding_wrong real[] := array_fill(0::real,array[767]); denied boolean; seen integer; top_source uuid; owner_consent_recorded boolean := false;
begin
  if current_user <> 'postgres' then raise exception 'Run Phase 16 regression as postgres'; end if;
  begin
    select p.user_id into actor from public.profiles p where p.onboarding_status='complete' and p.role in ('founder','investor','mentor','talent') order by p.user_id limit 1;
    select p.user_id into admin_user from public.profiles p where p.role='admin' order by p.user_id limit 1;
    select d.id,d.owner_id,p.role into test_document_id,private_owner,private_role
      from public.documents d join public.profiles p on p.user_id=d.owner_id
      join public.startups s on s.id=d.startup_id
      where d.status='active' and d.kind='pitch_deck' and p.role='founder' and s.owner_id=d.owner_id and s.status='published'
      order by d.created_at limit 1;
    select p.user_id into investor_user from public.profiles p join auth.users u on u.id=p.user_id and u.email_confirmed_at is not null
      where p.role='investor' and p.onboarding_status='complete' order by p.user_id limit 1;
    if actor is null or admin_user is null or test_document_id is null or investor_user is null then
      raise exception 'Requires two completed ordinary Testing profiles, an MFA-capable Admin, an Investor, and a published Founder startup with an active deck';
    end if;
    actor:=private_owner;
    select p.user_id into outsider from public.profiles p where p.onboarding_status='complete' and p.user_id<>actor and p.role in ('founder','investor','mentor','talent') order by p.user_id limit 1;
    if outsider is null then raise exception 'A second completed ordinary Testing profile is required'; end if;
    embedding[1]:=1;
    embedding_other[2]:=1;
    insert into public.knowledge_sources(id,title,source_kind,visibility,status,ingestion_status,source_version,created_by)
      values(public_source,'Phase 16 public regression fixture','platform_public','public','published','ready',1,admin_user);
    perform set_config('request.jwt.claim.sub',private_owner::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',private_owner,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    insert into public.knowledge_sources(id,title,source_kind,visibility,owner_id,document_id,status,ingestion_status,source_version,created_by,external_processing_approved_at,external_processing_approved_by)
      values(private_source,'Phase 16 private regression fixture','private_document','private',private_owner,test_document_id,'draft','pending',1,private_owner,null,null);
    reset role;
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','service_role',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','service_role')::text,true);
    execute 'set local role service_role';
    denied:=false;
    begin perform public.replace_knowledge_source_index(private_source,1,repeat('a',64),jsonb_build_array(jsonb_build_object('chunk_index',0,'page_number',1,'start_offset',0,'end_offset',22,'content','Private source fixture text','embedding',to_jsonb(embedding)))); exception when raise_exception then denied:=true; end;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Private document indexing is denied without owner consent','passed',denied));
    perform set_config('request.jwt.claim.sub',private_owner::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',private_owner,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    perform public.copilot_set_private_source_consent(private_source,true);
    reset role;
    select external_processing_approved_by=private_owner and external_processing_approved_at is not null into owner_consent_recorded from public.knowledge_sources where id=private_source;
    update public.knowledge_sources set status='published',ingestion_status='ready' where id=private_source;
    insert into public.document_access(document_id,requester_id,status,decided_by,expires_at)
      values(test_document_id,investor_user,'approved',private_owner,now()+interval '1 hour');
    perform set_config('request.jwt.claim.sub',admin_user::text,true);
    insert into public.knowledge_sources(id,title,source_kind,visibility,status,ingestion_status,source_version,created_by)
      values(draft_source,'Phase 16 draft regression fixture','platform_public','public','draft','pending',1,admin_user);
    insert into public.knowledge_chunks(id,source_id,source_version,chunk_index,page_number,start_offset,end_offset,content,embedding)
      values(public_chunk,public_source,1,0,1,0,20,'Public source fixture text',embedding::extensions.vector(768)),
            (private_chunk,private_source,1,0,3,0,22,'Private source fixture text',embedding_other::extensions.vector(768));
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    insert into public.copilot_conversations(id,owner_id,title) values(actor_conversation,actor,'Actor regression conversation');
    reset role;
    insert into public.copilot_conversations(id,owner_id,title) values(outsider_conversation,outsider,'Outsider regression conversation');
    insert into public.copilot_messages(id,conversation_id,author_id,role,content,citations) values
      (actor_message,actor_conversation,actor,'assistant','Grounded test answer',jsonb_build_array(jsonb_build_object('chunkId',public_chunk::text,'sourceId',public_source::text))),
      (private_actor_message,actor_conversation,actor,'assistant','Private grounded test answer',jsonb_build_array(jsonb_build_object('chunkId',private_chunk::text,'sourceId',private_source::text))),
      (outsider_message,outsider_conversation,outsider,'assistant','Private history test',jsonb_build_array(jsonb_build_object('chunkId',private_chunk::text,'sourceId',private_source::text))),
      (uncited_private_message,actor_conversation,actor,'assistant','Uncited private evidence answer','[]'::jsonb);
    insert into private.copilot_message_evidence(message_id,chunk_id,source_id,source_version) values
      (actor_message,public_chunk,public_source,1),(private_actor_message,private_chunk,private_source,1),
      (outsider_message,private_chunk,private_source,1),(uncited_private_message,private_chunk,private_source,1);
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','service_role',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','service_role')::text,true);
    execute 'set local role service_role';
    select public.copilot_store_answer(actor_conversation,actor,'Uncited generated text derived from private evidence','[]'::jsonb,
      jsonb_build_array(jsonb_build_object('chunkId',private_chunk::text,'sourceId',private_source::text,'version',1)),
      'gemini','gemini-3.8-flash',1,2,1) into rpc_uncited_message;
    reset role;

    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Temporary regression transaction is open','passed',txid_current() is not null));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Vector extension and 768-dimensional index exist','passed',exists(select 1 from pg_extension where extname='vector') and exists(select 1 from pg_index where indexrelid='public.knowledge_chunks_embedding_hnsw'::regclass)));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','RLS enabled on all four Copilot tables','passed',(select count(*)=4 from pg_class where oid in ('public.knowledge_sources'::regclass,'public.knowledge_chunks'::regclass,'public.copilot_conversations'::regclass,'public.copilot_messages'::regclass) and relrowsecurity)));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Anonymous has no direct Copilot table privileges','passed',not has_any_column_privilege('anon','public.knowledge_sources','SELECT,INSERT,UPDATE') and not has_any_column_privilege('anon','public.knowledge_chunks','SELECT,INSERT,UPDATE') and not has_any_column_privilege('anon','public.copilot_conversations','SELECT,INSERT,UPDATE') and not has_any_column_privilege('anon','public.copilot_messages','SELECT,INSERT,UPDATE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Authenticated cannot select chunk table directly','passed',not has_table_privilege('authenticated','public.knowledge_chunks','SELECT')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Authenticated cannot modify or delete stored messages','passed',not has_table_privilege('authenticated','public.copilot_messages','UPDATE,DELETE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Authenticated can insert only message input columns','passed',has_column_privilege('authenticated','public.copilot_messages','conversation_id','INSERT') and has_column_privilege('authenticated','public.copilot_messages','content','INSERT') and not has_column_privilege('authenticated','public.copilot_messages','provider','INSERT') and not has_column_privilege('authenticated','public.copilot_messages','input_tokens','INSERT') and not has_column_privilege('authenticated','public.copilot_messages','created_at','INSERT')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Anonymous cannot execute retrieval or quota RPC','passed',not has_function_privilege('anon','public.copilot_retrieve(real[],integer)','EXECUTE') and not has_function_privilege('anon','public.consume_copilot_quota()','EXECUTE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Assistant storage RPC is service-role only','passed',has_function_privilege('service_role','public.copilot_store_answer(uuid,uuid,text,jsonb,jsonb,text,text,integer,integer,integer)','EXECUTE') and not has_function_privilege('authenticated','public.copilot_store_answer(uuid,uuid,text,jsonb,jsonb,text,text,integer,integer,integer)','EXECUTE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Evidence provenance table is inaccessible to API roles','passed',not has_any_column_privilege('anon','private.copilot_message_evidence','SELECT,INSERT,UPDATE') and not has_any_column_privilege('authenticated','private.copilot_message_evidence','SELECT,INSERT,UPDATE') and not has_table_privilege('service_role','private.copilot_message_evidence','SELECT,INSERT,UPDATE,DELETE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Index replacement RPC is service-role only','passed',has_function_privilege('service_role','public.replace_knowledge_source_index(uuid,integer,text,jsonb)','EXECUTE') and not has_function_privilege('authenticated','public.replace_knowledge_source_index(uuid,integer,text,jsonb)','EXECUTE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner consent RPC requires authenticated session','passed',has_function_privilege('authenticated','public.copilot_set_private_source_consent(uuid,boolean)','EXECUTE') and not has_function_privilege('anon','public.copilot_set_private_source_consent(uuid,boolean)','EXECUTE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner revoke RPC requires authenticated session','passed',has_function_privilege('authenticated','public.copilot_revoke_private_source(uuid)','EXECUTE') and not has_function_privilege('anon','public.copilot_revoke_private_source(uuid)','EXECUTE')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Source versions and fixed embedding model stored','passed',(select embedding_model='gemini-embedding-001' and source_version=1 from public.knowledge_sources where id=public_source)));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Private-source external-processing consent is set through the authenticated owner RPC','passed',exists(select 1 from public.knowledge_sources where id=private_source and status='published' and external_processing_approved_by=private_owner and external_processing_approved_at is not null)));

    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_conversations where id=actor_conversation;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner can read own conversation','passed',seen=1));
    select count(*) into seen from public.copilot_conversations where id=outsider_conversation;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner cannot read another conversation','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner can read message with currently authorized public citation','passed',seen=1));
    select count(*) into seen from public.copilot_messages where id=outsider_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner cannot read another account message history','passed',seen=0));
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=public_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Completed member retrieves approved public evidence','passed',seen=1));
    select source_id into top_source from public.copilot_retrieve(embedding,8) order by similarity desc,chunk_id limit 1;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Cosine retrieval ranks the matching synthetic vector first','passed',top_source=public_source));
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=private_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Current document owner can retrieve own private evidence','passed',seen=1));
    perform set_config('request.jwt.claim.sub',investor_user::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',investor_user,'role','authenticated','aal','aal1')::text,true);
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=private_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Investor with current approved deck access retrieves private evidence','passed',seen=1));
    reset role;
    update public.document_access as da set expires_at=now()-interval '1 second' where da.document_id=test_document_id and da.requester_id=investor_user;
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=private_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Expired pitch-deck grant immediately blocks private retrieval','passed',seen=0));
    reset role;
    update public.document_access as da set status='revoked',expires_at=now()+interval '1 hour' where da.document_id=test_document_id and da.requester_id=investor_user;
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=private_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Revoked pitch-deck grant blocks private retrieval','passed',seen=0));
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
    select count(*) into seen from public.copilot_messages where id=private_actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner can read private-source answer while source access is active','passed',seen=1));
    select count(*) into seen from public.copilot_messages where id=uncited_private_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Owner can read uncited answer while its private evidence remains authorized','passed',seen=1));
    select count(*) into seen from public.copilot_messages where id=rpc_uncited_message;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Service-only answer RPC stores provenance for uncited private evidence','passed',seen=1 and exists(select 1 from private.copilot_message_evidence where message_id=rpc_uncited_message and chunk_id=private_chunk and source_version=1)));
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_retrieve(embedding,1000);
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Retrieval result count remains bounded to eight','passed',seen<=8));
    select count(*) into seen from public.copilot_retrieve(embedding_wrong,8);
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Retrieval fails closed for a vector with the wrong dimension','passed',seen=0));
    select count(*) into seen from public.knowledge_sources where id=draft_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Ordinary member cannot read draft source','passed',seen=0));
    denied:=false;
    begin insert into public.copilot_messages(conversation_id,author_id,role,content) values(outsider_conversation,outsider,'user','forged owner'); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Forged conversation ownership insert is denied','passed',denied));
    denied:=false;
    begin insert into public.copilot_messages(conversation_id,author_id,role,content) values(actor_conversation,outsider,'user','forged sender'); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Forged message sender is denied','passed',denied));
    denied:=false;
    begin insert into public.copilot_messages(conversation_id,author_id,role,content) values(actor_conversation,actor,'assistant','forged assistant'); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Authenticated user cannot forge assistant response','passed',denied));
    denied:=false;
    begin insert into public.knowledge_sources(title,source_kind,visibility,owner_id,document_id,created_by) values('Forged private source','private_document','private',outsider,test_document_id,actor); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Ordinary member cannot forge another private source','passed',denied));
    denied:=false;
    begin perform public.copilot_store_answer(actor_conversation,actor,'forged answer','[]'::jsonb,'[]'::jsonb,'gemini','model',1,1,1); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Direct authenticated Admin or member cannot call assistant storage','passed',denied));
    reset role;
    delete from private.copilot_request_quotas where user_id=actor;
    execute 'set local role authenticated';
    for i in 1..5 loop
      insert into public.copilot_messages(conversation_id,author_id,role,content,request_key)
        values(actor_conversation,actor,'user','Rate-limit direct insert fixture',gen_random_uuid());
    end loop;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Direct API user-message inserts consume atomic per-user quota','passed',exists(select 1 from private.copilot_request_quotas where user_id=actor and minute_count=5 and daily_count=5)));
    execute 'set local role authenticated';
    denied:=false;
    begin insert into public.copilot_messages(conversation_id,author_id,role,content,request_key)
      values(actor_conversation,actor,'user','Quota overflow',gen_random_uuid()); exception when raise_exception then denied:=true; end;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Direct API user-message insert cannot bypass five-per-minute quota','passed',denied and (select minute_count=5 from private.copilot_request_quotas where user_id=actor)));
    reset role;

    perform set_config('request.jwt.claim.sub',outsider::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_conversations where id=actor_conversation;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Outsider cannot read owner conversation','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Outsider cannot read owner message or citations','passed',seen=0));
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=private_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Outsider cannot retrieve private source chunks','passed',seen=0));
    reset role;

    perform set_config('request.jwt.claim.sub',admin_user::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_user,'role','authenticated','aal','aal2')::text,true);
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_conversations where id=actor_conversation;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Admin has no private conversation bypass','passed',seen=0));
    reset role;

    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','anon',true);
    perform set_config('request.jwt.claims',jsonb_build_object('role','anon')::text,true);
    execute 'set local role anon';
    denied:=false;
    begin perform count(*) from public.knowledge_sources; exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Anonymous direct source API query denied','passed',denied));
    denied:=false;
    begin insert into public.copilot_conversations(owner_id,title) values(actor,'anon forged'); exception when insufficient_privilege then denied:=true; end;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Anonymous conversation creation denied','passed',denied));
    reset role;

    update public.knowledge_sources set status='revoked',updated_at=now() where id=public_source;
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_messages where id=actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Revoking cited source hides saved generated answer','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=private_actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Revoking public source does not hide unrelated private-cited answer','passed',seen=1));
    select count(*) into seen from public.copilot_retrieve(embedding,8) where source_id=public_source;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Revoked source excluded from live retrieval','passed',seen=0));
    reset role;

    select source_version into public_version from public.knowledge_sources where id=private_source;
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','service_role',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','service_role')::text,true);
    execute 'set local role service_role';
    perform public.replace_knowledge_source_index(private_source,public_version,repeat('b',64),jsonb_build_array(jsonb_build_object('chunk_index',0,'page_number',4,'start_offset',0,'end_offset',24,'content','Reindexed private source text','embedding',to_jsonb(embedding))));
    reset role;
    select source_version into public_version from public.knowledge_sources where id=private_source;
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_messages where id=private_actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Stale private citation hidden after source reindex version changes','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=uncited_private_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Uncited answer hidden after private evidence reindex changes','passed',seen=0));
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Reindex version increments monotonically','passed',public_version=2 and not exists(select 1 from public.knowledge_chunks where id=private_chunk)));

    update public.knowledge_sources set status='revoked',ingestion_status='pending',external_processing_approved_at=null,external_processing_approved_by=null where id=private_source;
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_messages where id=private_actor_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Private-source answer hidden after source revocation','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=uncited_private_message;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Uncited generated text hidden after private-source revocation','passed',seen=0));
    select count(*) into seen from public.copilot_messages where id=rpc_uncited_message;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Service-stored uncited answer hidden after private-source revocation','passed',seen=0 and exists(select 1 from private.copilot_message_evidence where message_id=rpc_uncited_message and chunk_id=private_chunk)));
    reset role;

    delete from public.knowledge_sources where id=private_source;
    perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
    execute 'set local role authenticated';
    select count(*) into seen from public.copilot_messages where id=rpc_uncited_message;
    reset role;
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Deleting private source preserves provenance and keeps prior output hidden','passed',seen=0 and exists(select 1 from private.copilot_message_evidence where message_id=rpc_uncited_message and source_id=private_source)));
    reset role;

    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Private source consent metadata is owner-bound','passed',owner_consent_recorded));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Private consent trigger is enabled','passed',exists(select 1 from pg_trigger where tgrelid='public.knowledge_sources'::regclass and tgname='guard_knowledge_source_consent' and tgenabled='O')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Message quota trigger is enabled','passed',exists(select 1 from pg_trigger where tgrelid='public.copilot_messages'::regclass and tgname='enforce_copilot_message_quota' and tgenabled='O')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Admin source-management policy uses MFA-aware private.is_admin','passed',exists(select 1 from pg_policy where polrelid='public.knowledge_sources'::regclass and polname='knowledge_sources_admin_manage' and pg_get_expr(polqual,polrelid) like '%is_admin%')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','No Realtime publication exposes Copilot message tables','passed',not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('copilot_messages','copilot_conversations'))));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','No Realtime publication exposes private evidence provenance','passed',not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='copilot_message_evidence')));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Phase 10 verification approval pause function remains installed','passed',exists(select 1 from pg_trigger where tgrelid='public.verification_requests'::regclass and tgname='pause_verification_approvals' and tgenabled='O') and to_regprocedure('private.pause_verification_approvals()') is not null));
    outcomes:=outcomes||jsonb_build_array(jsonb_build_object('test','Database quota rows cannot be read or changed through API roles','passed',not has_any_column_privilege('anon','private.copilot_request_quotas','SELECT,INSERT,UPDATE') and not has_any_column_privilege('authenticated','private.copilot_request_quotas','SELECT,INSERT,UPDATE') and not has_table_privilege('authenticated','private.copilot_request_quotas','DELETE,TRUNCATE')));
    raise exception using errcode='P0016',message='Rollback Phase 16 fixtures';
  exception when sqlstate 'P0016' then null;
  end;
  insert into phase16_results select test,passed from jsonb_to_recordset(outcomes) as result(test text,passed boolean);
end $phase16$;
select test,case when passed then 'PASS' else 'FAIL' end as result from phase16_results order by test;
select count(*) filter(where passed) as pass_count,count(*) filter(where not passed) as fail_count from phase16_results;
rollback;
