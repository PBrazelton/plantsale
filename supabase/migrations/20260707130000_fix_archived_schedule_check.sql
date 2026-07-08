-- Fix: archiving a draft was impossible. The transition guard allows
-- draft → archived, but non_draft_requires_schedule treated 'archived'
-- like every other non-draft status and demanded a full schedule — which
-- a dateless draft can't satisfy. Archived is terminal and storefront-
-- invisible, so it is exempted alongside draft.

alter table sales drop constraint non_draft_requires_schedule;

alter table sales add constraint non_draft_requires_schedule check (
  status in ('draft', 'archived')
  or (
    order_opens_at is not null
    and order_closes_at is not null
    and pickup_at is not null
    and pickup_location is not null
  )
);
