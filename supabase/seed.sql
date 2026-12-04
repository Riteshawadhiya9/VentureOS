-- Local development only. `supabase db reset` may load this file; `db push` does not.
-- Fictional organizations and funding programs; never apply to hosted production.
insert into public.funding_opportunities(title,source_url,eligibility,status,source_version) values
 ('Aurora Prototype Grant','https://example.org/aurora-grant','Fictional early-stage climate hardware teams','published','synthetic-dev-1'),
 ('Nimbus Research Fellowship','https://example.org/nimbus-fellowship','Fictional university spinouts in applied AI','published','synthetic-dev-1');
