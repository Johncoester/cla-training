-- Talk to the AI (Dec 4 2026): changes the team approves in conversation.
-- kind 'rule'   = a standing review rule a team member approved; active rules are added to every review.
-- kind 'layout' = a page/layout request; NOT applied. Waits for John (layout changes come only from John).
create table if not exists title_review.suggestions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('rule','layout')),
  text text not null,
  reviewer_name text,
  review_id uuid references title_review.reviews(id) on delete set null,
  status text not null default 'pending' check (status in ('active','pending','done','retired'))
);
create table if not exists title_review.talks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  review_id uuid references title_review.reviews(id) on delete cascade,
  reviewer_name text,
  said text,
  reply text,
  proposals jsonb
);
alter table title_review.suggestions enable row level security;
alter table title_review.talks enable row level security;
revoke all on title_review.suggestions, title_review.talks from public, anon, authenticated;
