-- Cyber Vocabulary database schema
-- Run this file in Supabase SQL Editor before using the app.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  term text not null,
  term_key text generated always as (lower(btrim(term))) stored,
  translation text not null,
  category text not null default 'General',
  note text,
  example text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vocabulary_term_not_blank check (length(btrim(term)) > 0),
  constraint vocabulary_translation_not_blank check (length(btrim(translation)) > 0),
  constraint vocabulary_term_key_unique unique (term_key)
);

create index if not exists vocabulary_category_idx on public.vocabulary(category);
create index if not exists vocabulary_created_at_idx on public.vocabulary(created_at desc);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_vocabulary_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_vocabulary_admin() from public;
grant execute on function public.is_vocabulary_admin() to authenticated;

-- Explicit table grants; RLS policies below still decide which rows/actions are allowed.
grant select on public.categories, public.vocabulary to anon, authenticated;
grant select on public.admin_users to authenticated;
grant insert, update, delete on public.categories, public.vocabulary to authenticated;

alter table public.categories enable row level security;
alter table public.vocabulary enable row level security;
alter table public.admin_users enable row level security;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists vocabulary_set_updated_at on public.vocabulary;
create trigger vocabulary_set_updated_at
before update on public.vocabulary
for each row execute function public.set_updated_at();

-- Public visitors may read vocabulary and category names only.
drop policy if exists "Anyone can read categories" on public.categories;
create policy "Anyone can read categories" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "Admins can manage categories" on public.categories;
create policy "Admins can manage categories" on public.categories
  for all to authenticated
  using (public.is_vocabulary_admin())
  with check (public.is_vocabulary_admin());

drop policy if exists "Anyone can read vocabulary" on public.vocabulary;
create policy "Anyone can read vocabulary" on public.vocabulary
  for select to anon, authenticated using (true);

drop policy if exists "Admins can insert vocabulary" on public.vocabulary;
create policy "Admins can insert vocabulary" on public.vocabulary
  for insert to authenticated with check (public.is_vocabulary_admin());

drop policy if exists "Admins can update vocabulary" on public.vocabulary;
create policy "Admins can update vocabulary" on public.vocabulary
  for update to authenticated
  using (public.is_vocabulary_admin())
  with check (public.is_vocabulary_admin());

drop policy if exists "Admins can delete vocabulary" on public.vocabulary;
create policy "Admins can delete vocabulary" on public.vocabulary
  for delete to authenticated using (public.is_vocabulary_admin());

-- An administrator can read only their own allow-list row.
drop policy if exists "Admins can view own admin row" on public.admin_users;
create policy "Admins can view own admin row" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

-- Safe initial vocabulary: users can extend or replace these from the admin console.
insert into public.categories(name) values
  ('Cybersecurity'), ('SOC'), ('Networking'), ('Linux'), ('Threat Intelligence'), ('SIEM'), ('EDR'), ('General')
on conflict (name) do nothing;

insert into public.vocabulary(term, translation, category, note) values
  ('Threat', 'تهديد', 'Cybersecurity', 'أي ظرف أو حدث يمكن أن يؤثر سلبًا على الأنظمة أو البيانات.'),
  ('Vulnerability', 'ثغرة أمنية', 'Cybersecurity', 'نقطة ضعف يمكن استغلالها.'),
  ('Exploit', 'استغلال ثغرة', 'Cybersecurity', 'طريقة أو كود يستفيد من ثغرة لتنفيذ فعل غير مصرح به.'),
  ('Malware', 'برمجيات خبيثة', 'Cybersecurity', 'برنامج صُمم لإلحاق الضرر أو تنفيذ نشاط ضار.'),
  ('Incident Response', 'الاستجابة للحوادث', 'SOC', 'الخطوات المنظمة لاكتشاف الحوادث الأمنية واحتوائها ومعالجتها.'),
  ('Log Analysis', 'تحليل السجلات', 'SOC', 'فحص السجلات لاكتشاف الأنشطة والأحداث غير المعتادة.'),
  ('Security Event', 'حدث أمني', 'SOC', 'نشاط مسجل قد تكون له دلالة أمنية.'),
  ('Indicator of Compromise (IOC)', 'مؤشر اختراق', 'Threat Intelligence', 'دليل قد يشير إلى اختراق أو نشاط ضار.'),
  ('Phishing', 'التصيد الاحتيالي', 'Cybersecurity', 'محاولة خداع المستخدم للحصول على بيانات أو تنفيذ إجراء.'),
  ('Firewall', 'جدار الحماية', 'Networking', 'يتحكم في حركة مرور الشبكة وفق قواعد محددة.'),
  ('Authentication', 'المصادقة', 'Cybersecurity', 'التحقق من هوية المستخدم أو النظام.'),
  ('Authorization', 'التفويض / تحديد الصلاحيات', 'Cybersecurity', 'تحديد ما يُسمح للهوية بالوصول إليه أو تنفيذه.')
on conflict (term_key) do nothing;
