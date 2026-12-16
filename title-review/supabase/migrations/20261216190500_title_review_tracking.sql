-- Follow-up tracking on checklist items (John, Dec 16 2026): who is working on an item, what it is waiting on, and notes.
create table if not exists title_review.tracking (
  review_id uuid not null references title_review.reviews(id) on delete cascade,
  finding_id text not null,
  status text not null default 'open' check (status in ('open','working','waiting','done')),
  owner text,
  waiting_on text,
  follow_up date,
  updated_by text,
  updated_at timestamptz not null default now(),
  primary key (review_id, finding_id)
);
create table if not exists title_review.tracking_notes (
  id bigint generated always as identity primary key,
  review_id uuid not null references title_review.reviews(id) on delete cascade,
  finding_id text not null,
  note text not null,
  by_name text,
  auto boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists tracking_notes_review_idx on title_review.tracking_notes (review_id, finding_id, created_at);
alter table title_review.tracking enable row level security;
alter table title_review.tracking_notes enable row level security;
-- No policies on purpose: like the rest of this schema, only the edge functions (database owner) read and write these.
