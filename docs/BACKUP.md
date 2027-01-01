# نسخة احتياطية قبل أي تعديل في الفلوس

## القاعدة
**قبل أي كتابة على بيانات الفلوس** (`students.amount_due` · `students.manual_due` · `payments` · أي تعديل جماعي على المستحقات أو الأسعار) لازم تتاخد نسخة من الداتا الأول.

## ليه
مشروع Supabase بتاع أشبال على الخطة المجانية، والخطة المجانية **مفيهاش نسخ احتياطي تلقائي**. النسخ اليومي بيبدأ من خطة Pro وطالع. يعني أي تعديل في الفلوس مالوش رجعة من عند Supabase.

## إزاي تاخد نسخة
النسخة بتتاخد من الـREST API بمفتاح service role (موجود في Vercel → Settings → Environment Variables باسم `SUPABASE_SERVICE_ROLE_KEY`)، جدول جدول، مع pagination بـ`Range`:

```bash
# 1) هات المفتاح
K=$(curl -s -H "Authorization: Bearer $VERCEL_TOKEN" \
  "https://api.vercel.com/v9/projects/ashbal-islam/env/<ENV_ID>?decrypt=true" | jq -r .value)

# 2) قائمة الجداول
curl -s "https://bmemllsjduxlqmwnpfya.supabase.co/rest/v1/" \
  -H "apikey: $K" -H "Authorization: Bearer $K" -H "Accept: application/openapi+json" > openapi.json

# 3) صدّر كل جدول (أو الجداول اللي فيها فلوس على الأقل: students · payments · attendance · schedule_entries · packages · activity_log)
curl -s "https://bmemllsjduxlqmwnpfya.supabase.co/rest/v1/students?select=*" \
  -H "apikey: $K" -H "Authorization: Bearer $K" \
  -H "Range: 0-999" -H "Range-Unit: items" > students.json
```

الجداول اللي فيها فلوس: `students` (`amount_due`, `manual_due`, `price_per_session`, `teacher_session_rate`)، `payments` (`amount`, `due_after`)، `packages` (`price`)، `courses` (`price`)، و`activity_log` (فيه تاريخ كل تعديل مالي).

## نسخة 2027-01-01
اتاخدت نسخة كاملة من الـ15 جدول قبل أي تعديل مالي جديد (130 طالب · 360 دفعة · 2,054 حضور · 4,235 سطر نشاط)، محفوظة عند فريق التطوير كـCSV + JSON مع `_manifest.json` فيه عدد الصفوف وبصمة كل ملف.
