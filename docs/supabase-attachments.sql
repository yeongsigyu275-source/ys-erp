-- 첨부파일 (검사성적서·사진·보고서·영수증) : Supabase 연결용 스키마
-- 데모의 src/attach/model.ts 의 Attachment 와 1:1 대응합니다.
-- 파일 본문은 Storage 버킷 'attachments' 의 storage_path 에, 메타 정보는 이 테이블에 저장합니다.

insert into storage.buckets (id, name, public) values ('attachments', 'attachments', false)
on conflict (id) do nothing;

create table if not exists public.attachments (
  id            uuid primary key default gen_random_uuid(),
  entity_type   text not null check (entity_type in ('iqc','fat','ncr','install','as','ecr','eco','expense')),
  entity_id     text not null,              -- 문서 번호 (NCR-26-021, FAT-1235-1, 경비 id …)
  category      text not null,              -- 구분 (검사성적서, 불량 사진 …)
  file_name     text not null,
  mime_type     text,
  size_bytes    bigint not null default 0,
  storage_path  text not null unique,       -- <entity_type>/<entity_id>/<id>_<file_name>
  uploaded_by   uuid references auth.users(id),
  uploaded_at   timestamptz not null default now()
);
create index if not exists attachments_entity_idx on public.attachments (entity_type, entity_id);

alter table public.attachments enable row level security;
-- 사내 로그인 사용자만 조회·등록, 삭제는 올린 사람만
create policy "attachments read"   on public.attachments for select to authenticated using (true);
create policy "attachments insert" on public.attachments for insert to authenticated with check (uploaded_by = auth.uid());
create policy "attachments delete" on public.attachments for delete to authenticated using (uploaded_by = auth.uid());

create policy "files read"   on storage.objects for select to authenticated using (bucket_id = 'attachments');
create policy "files upload" on storage.objects for insert to authenticated with check (bucket_id = 'attachments');
create policy "files delete" on storage.objects for delete to authenticated using (bucket_id = 'attachments' and owner = auth.uid());
