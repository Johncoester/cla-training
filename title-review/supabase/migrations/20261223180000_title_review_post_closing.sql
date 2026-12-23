-- Post Closing review (Matt Landsberg, Dec 23 2026). One row per scanned closing package; one row per 20-page part sent to the AI.
-- Nothing here is ever deleted by the app: there is no delete action. Closing packages hold IDs and loan papers, so the
-- post-closing service only answers signed-in people on the invite list (the other title-review services use a typed name).
create table if not exists title_review.post_closings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by text not null,
  file_no text, buyer text, address text,
  original jsonb,                                -- {path, name, bytes, stored}
  pages int not null default 0,
  status text not null default 'uploading' check (status in ('uploading','running','done','error')),
  overrides jsonb not null default '{}'::jsonb,  -- {"<first page of a document>": "category"} set by a person
  decisions jsonb not null default '{}'::jsonb,  -- {"<page>": {decision, note, by, at}} a person's call on each flag
  reviewed_by text, reviewed_at timestamptz
);
create table if not exists title_review.post_closing_parts (
  id uuid primary key default gen_random_uuid(),
  post_closing_id uuid not null references title_review.post_closings(id),
  idx int not null, from_page int not null, to_page int not null,
  path text not null,
  status text not null default 'waiting' check (status in ('waiting','running','done','error')),
  result jsonb, usage jsonb, error text, started_at timestamptz, completed_at timestamptz,
  unique (post_closing_id, idx)
);
create index if not exists post_closings_search_idx on title_review.post_closings (created_at desc);
alter table title_review.post_closings enable row level security;
alter table title_review.post_closing_parts enable row level security;
