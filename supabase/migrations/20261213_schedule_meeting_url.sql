-- رابط الحلقة الثابت لكل موعد (بدل غرفة اللايف اللي كانت بتتولّد من id الموعد)
alter table public.schedule_entries
  add column if not exists meeting_url text;

-- نقل آخر رابط ZOOM= من notes للعمود الجديد (notes نفسها بنسيبها زي ما هي)
update public.schedule_entries
set meeting_url = substring(notes from 'ZOOM=(https?://\S+)')
where meeting_url is null
  and notes ~ 'ZOOM=https?://';
