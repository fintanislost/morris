-- Starter schema for Morris
-- PostgreSQL-oriented SQL

create table if not exists app_user (
  id uuid primary key,
  email text unique,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists storage_location (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  parent_id uuid references storage_location(id) on delete set null,
  name text not null,
  note text,
  label_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type item_type as enum (
  'stamp_set',
  'coordinating_die',
  'standalone_die',
  'stencil',
  'embossing_folder',
  'ink_pad',
  'cardstock',
  'paper_pad',
  'embellishment',
  'tool_machine'
);

create type quantity_mode as enum (
  'discrete',
  'consumable',
  'reference'
);

create table if not exists item (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  item_type item_type not null,
  name text not null,
  brand text,
  product_line text,
  sku text,
  barcode text,
  description text,
  notes text,
  primary_image_url text,
  storage_location_id uuid references storage_location(id) on delete set null,
  quantity_mode quantity_mode not null default 'discrete',
  quantity_owned numeric(10,2) not null default 1,
  quantity_unit text not null default 'each',
  color_family text,
  color_name text,
  dimensions_json jsonb not null default '{}'::jsonb,
  metadata_json jsonb not null default '{}'::jsonb,
  theme_tags text[] not null default '{}',
  occasion_tags text[] not null default '{}',
  card_format_tags text[] not null default '{}',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_item_user_barcode_unique
  on item(user_id, barcode)
  where barcode is not null and is_archived = false;

create index if not exists idx_item_user_type on item(user_id, item_type);
create index if not exists idx_item_user_brand on item(user_id, brand);
create index if not exists idx_item_user_name on item(user_id, name);
create index if not exists idx_item_storage_location on item(storage_location_id);

create table if not exists sentiment_entry (
  id uuid primary key,
  item_id uuid not null references item(id) on delete cascade,
  text_original text not null,
  text_normalized text not null,
  category text,
  created_at timestamptz not null default now()
);

create index if not exists idx_sentiment_item on sentiment_entry(item_id);
create index if not exists idx_sentiment_normalized on sentiment_entry(text_normalized);

create type relationship_type as enum (
  'matching_die',
  'matching_stamp',
  'companion_stencil',
  'companion_paper',
  'bundle_member',
  'duplicate_of'
);

create table if not exists item_relationship (
  id uuid primary key,
  source_item_id uuid not null references item(id) on delete cascade,
  target_item_id uuid not null references item(id) on delete cascade,
  relationship_type relationship_type not null,
  is_bidirectional boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_item_relationship_not_self check (source_item_id <> target_item_id)
);

create unique index if not exists idx_item_relationship_unique
  on item_relationship(source_item_id, target_item_id, relationship_type);

create type project_status as enum (
  'idea',
  'planned',
  'in_progress',
  'done',
  'archived'
);

create table if not exists project (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  title text not null,
  status project_status not null default 'idea',
  occasion text,
  card_format text,
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type project_item_role as enum (
  'required',
  'optional',
  'tool',
  'used'
);

create table if not exists project_item (
  id uuid primary key,
  project_id uuid not null references project(id) on delete cascade,
  item_id uuid not null references item(id) on delete cascade,
  role project_item_role not null,
  quantity_required numeric(10,2),
  quantity_unit text,
  quantity_reserved numeric(10,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_item_project on project_item(project_id);
create index if not exists idx_project_item_item on project_item(item_id);

create table if not exists shopping_list_item (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  project_id uuid references project(id) on delete set null,
  item_id uuid references item(id) on delete set null,
  label text not null,
  desired_quantity numeric(10,2),
  quantity_unit text,
  reason text,
  is_purchased boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
