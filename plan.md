# خطة إعادة بناء موقع مكتبة العنقاء (Phoenix Library)

> المرجع: المشروع القديم في `../phoenix-library-bootstrap` (TanStack Start + Supabase).
> الهدف: بناء نفس الموقع وإكماله باستخدام **Express** للخادم و**Next.js** للواجهة و**PostgreSQL** لقاعدة البيانات.
> طريقة المتابعة: نعلّم كل مهمة تنتهي بـ `[x]`.

---

## 1. القرارات المعتمدة

| الموضوع | القرار |
|---|---|
| الخادم (Backend) | Express + TypeScript |
| الواجهة (Frontend) | Next.js (App Router) + TypeScript |
| قاعدة البيانات | PostgreSQL |
| طبقة الوصول للبيانات | Drizzle ORM + drizzle-kit للترحيلات |
| تسجيل الدخول | نظام خاص بنا: بريد وكلمة مرور + Google OAuth، والجلسات في كوكيز `httpOnly` |
| تخزين الصور | Cloudinary |
| التحقق من المدخلات | zod، ومخططاته مشتركة بين الخادم والواجهة |
| التصميم | نُبقي Bootstrap 5.3 وملفات CSS ومكونات Radix من المشروع القديم حتى يبقى الشكل مطابقاً |
| اللغات | العربية (افتراضية، من اليمين لليسار) والإنجليزية عبر `next-intl` |
| مكان المشروع | مجلد جديد `Projects/phoenix-library`، والمشروع القديم يبقى مرجعاً فقط |

**لماذا PostgreSQL؟** البيانات مترابطة (كتاب ← نسخ ← حجوزات ← إعارات ← مستخدمون)، ونحتاج transactions مع قفل الصفوف لمنع حجز النسخة نفسها مرتين، ومخطط SQL الجاهز في المشروع القديم قابل لإعادة الاستخدام.

---

## 2. هيكل المشروع

```
phoenix-library/
├── apps/
│   ├── api/                      ← Express
│   │   ├── src/
│   │   │   ├── config/           ← قراءة متغيرات البيئة والتحقق منها بـ zod
│   │   │   ├── db/               ← schema.ts، الاتصال، seed
│   │   │   ├── modules/          ← وحدة لكل مجال (auth, books, loans, ...)
│   │   │   │   └── books/
│   │   │   │       ├── books.routes.ts
│   │   │   │       ├── books.controller.ts
│   │   │   │       └── books.service.ts
│   │   │   ├── middlewares/      ← auth, requireRole, validate, errorHandler, rateLimit
│   │   │   ├── lib/              ← cloudinary, mailer, tokens, csv, logger
│   │   │   ├── jobs/             ← المهام المجدولة (node-cron)
│   │   │   ├── app.ts            ← إنشاء تطبيق Express
│   │   │   └── server.ts         ← تشغيل الخادم
│   │   ├── drizzle/              ← ملفات الترحيل
│   │   └── tests/
│   └── web/                      ← Next.js
│       ├── src/
│       │   ├── app/[locale]/     ← الصفحات
│       │   ├── components/       ← ui/ (منقولة)، layout/، forms/ ...
│       │   ├── lib/              ← api-client, auth, query-client
│       │   ├── messages/         ← ar.json, en.json
│       │   ├── styles/           ← bootstrap-custom.css, legacy-design.css, phoenix-overrides.css
│       │   └── middleware.ts     ← اللغة + حماية /reader و/admin
│       └── public/images/
├── packages/
│   └── shared/                   ← مخططات zod، الأنواع، الثوابت (الأدوار، الحالات)
├── docker-compose.yml            ← Postgres + Mailpit (بريد تجريبي للتطوير)
├── package.json                  ← npm workspaces
├── .env.example
└── plan.md
```

**الاتصال بين الواجهة والخادم:** يمرر Next.js كل طلبات `/api/*` إلى Express عبر `rewrites`، فيبدو الموقع والخادم كأنهما على نفس النطاق. بهذا تعمل الكوكيز ببساطة ولا نحتاج إعدادات CORS معقدة.

---

## المرحلة 0: التجهيز

- [x] `git init` وملف `.gitignore` (node_modules، .env، .next، dist)
- [x] `package.json` رئيسي مع npm workspaces: `apps/*` و`packages/*`
- [x] إعداد TypeScript مشترك (`tsconfig.base.json`، وTypeScript 5.9 لأن typescript-eslint لا يدعم 7 بعد)
- [x] ESLint + Prettier مشتركان (ننقل إعدادات `.prettierrc` من المشروع القديم)
- [x] `docker-compose.yml`: خدمة Postgres 16 وخدمة Mailpit، مع قاعدة `phoenix_test` للاختبارات (تعمل، وقاعدتا `phoenix` و`phoenix_test` موجودتان)
- [x] إنشاء `apps/api` بهيكل Express فارغ مع نقطة `GET /api/health` واختبارها
- [x] إنشاء `apps/web` (Next.js 16.5، App Router + TypeScript + src/)، مكتوب يدوياً بدل `create-next-app`
- [x] إنشاء `packages/shared`
- [x] سكربتات في الجذر: `dev` (يشغّل الاثنين معاً)، `build`، `lint`، `typecheck`، `test`، `format`، `db:up`، `db:down`
- [x] سكربتات `db:generate` و`db:migrate` و`db:seed` و`db:studio` (و`db:migrate:prod` للإنتاج)
- [x] ملف `.env.example` لكل تطبيق (انظر القسم 9)
- [x] إضافة `rewrites` في `next.config` لتمرير `/api/*` إلى Express

**تنتهي المرحلة عندما:** يعمل `npm run dev` فيفتح الموقع، ويرد `/api/health` بنجاح من خلال Next.js.

---

## المرحلة 1: قاعدة البيانات

المصدر: `../phoenix-library-bootstrap/drizzle/migrations/0000_phoenix_library_schema.sql` و`0001_tighten_five_rls_policies.sql`.

### 1.1 ما ننقله كما هو
- [x] نوع الأدوار `app_role`: `reader`، `librarian`، `admin`
- [x] الجداول: `profiles`، `user_roles`، `categories`، `authors`، `books`، `book_copies`، `reservations`، `loans`، `favorites`، `notifications`، `rescued_books`، `events`، `event_registrations`، `articles`، `donation_requests`، `volunteer_requests`، `partners`، `contact_messages`، `site_settings`، `audit_logs`
- [x] كل القيود (CHECK، UNIQUE، المفاتيح الأجنبية) والفهارس، مع فهارس إضافية على المفاتيح الأجنبية والحالات
- [x] حدود أطوال الحقول وصيغة البريد من ملف الترحيل `0001`، وتطبيقها أيضاً في مخططات zod (`packages/shared/src/limits.ts` و`schemas/forms.ts`)

### 1.2 ما نحذفه (خاص بـ Supabase)
- [x] الإشارات إلى `auth.users` ودالة `auth.uid()`
- [x] سياسات RLS كلها، فالصلاحيات تنتقل إلى Express
- [x] الـ trigger `on_auth_user_created`، والملف الشخصي يُنشأ داخل خدمة التسجيل
- [x] دوال plpgsql، فمنطقها ينتقل إلى services في المرحلة 2

### 1.3 ما نضيفه
- [x] جدول `users`: `id`، `email` (فريد، بأحرف صغيرة)، `password_hash` (قد يكون فارغاً لمستخدمي Google)، `google_id`، `email_verified_at`، `is_active`، `created_at`، `updated_at`
- [x] جدول `sessions`: `id`، `user_id`، `refresh_token_hash`، `user_agent`، `ip`، `expires_at`، `revoked_at`، مع `family_id` و`replaced_by_id` لكشف إعادة استخدام refresh token
- [x] جدول `email_tokens`: `user_id`، `token_hash`، `type` (`verify_email` | `reset_password`)، `expires_at`، `used_at`
- [x] أعمدة الصور في الجداول التي فيها صور: `image_url` و`image_public_id` (معرّف الصورة في Cloudinary، نحتاجه للحذف). في الكتب: `cover_url` و`cover_public_id`
- [x] عمود بحث نصي (`tsvector`) على الكتب مع فهرس GIN، لدعم البحث بالعربية والإنجليزية

### 1.4 الترحيل والبيانات الأولية
- [x] كتابة `apps/api/src/db/schema.ts` بـ Drizzle
- [x] توليد أول ملف ترحيل (`drizzle/0000_init.sql`) وتطبيقه على قاعدة Docker
- [x] سكربت `seed`: إعدادات الموقع (مدة الإعارة 14 يوماً، تجديدان كحد أقصى، 3 إعارات نشطة كحد أقصى، روابط التبرع وInstagram)، والتصنيفات والكتب والنسخ والفعاليات التجريبية من الملف القديم
- [x] إنشاء حساب المدير الأول من متغيرات البيئة `SEED_ADMIN_EMAIL` و`SEED_ADMIN_PASSWORD` (⚠️ القيمتان لم تُضافا بعد إلى `.env`، فالسكربت يتخطى المدير حالياً)

**تنتهي المرحلة عندما:** يبني `npm run db:migrate && npm run db:seed` قاعدة بيانات كاملة فيها بيانات تجريبية.

---

## المرحلة 2: الخادم (Express)

### 2.1 الأساسيات
- [x] قراءة متغيرات البيئة والتحقق منها بـ zod عند التشغيل، فيتوقف الخادم إذا نقص متغير
- [x] Middlewares عامة: `helmet`، `express.json` بحد للحجم، `cookie-parser`، تسجيل الطلبات بـ `pino-http`
- [x] `validate(schema)`: التحقق من body وquery وparams بـ zod
- [x] `errorHandler` موحّد بصيغة رد ثابتة: `{ error: { code, message, details? } }`
- [x] فئة أخطاء خاصة `AppError` (404، 403، 409، 422...)
- [x] تقسيم النتائج إلى صفحات بصيغة موحدة: `?page=&limit=` ← `{ data, meta: { page, limit, total } }`
- [x] `rateLimit` على تسجيل الدخول ونماذج الزوار (`authRateLimit` و`formRateLimit` جاهزان، ويُركَّبان على المسارات في 2.2 و2.5)
- [x] حماية CSRF: كوكيز `SameSite=Lax` مع التحقق من ترويسة `Origin` في الطلبات التي تعدّل البيانات

### 2.2 تسجيل الدخول (نظام خاص)
- [x] تشفير كلمات المرور بـ `argon2`
- [x] **Access token:** JWT صالح 15 دقيقة، في كوكي `httpOnly` + `Secure` + `SameSite=Lax`
- [x] **Refresh token:** نص عشوائي صالح 30 يوماً، يُحفظ مشفّراً (hash) في جدول `sessions`، ويُستبدل بآخر جديد عند كل تجديد. إذا أُعيد استخدام token قديم تُلغى كل جلسات المستخدم
- [x] تأكيد البريد الإلكتروني برابط صالح 24 ساعة
- [x] استعادة كلمة المرور برابط صالح ساعة واحدة يُستخدم مرة واحدة
- [x] Google OAuth (authorization code flow مع `state` وPKCE) عبر مكتبة `arctic`، مع ربط الحساب إذا كان البريد مسجلاً مسبقاً (⚠️ الكود جاهز ومختبَر، ويعمل بعد إضافة `GOOGLE_CLIENT_ID` و`GOOGLE_CLIENT_SECRET`)
- [x] Middleware `authenticate` يقرأ المستخدم من الكوكي، و`requireRole(...roles)` للصلاحيات
- [x] تسجيل الخروج يلغي الجلسة الحالية، مع خيار "تسجيل الخروج من كل الأجهزة"

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | `/api/auth/register` | إنشاء حساب، ويُنشأ معه profile ودور `reader` |
| POST | `/api/auth/login` | تسجيل الدخول |
| POST | `/api/auth/logout` | تسجيل الخروج |
| POST | `/api/auth/logout-all` | الخروج من كل الأجهزة |
| POST | `/api/auth/refresh` | تجديد الجلسة |
| GET | `/api/auth/me` | المستخدم الحالي وملفه الشخصي وأدواره |
| POST | `/api/auth/verify-email` | تأكيد البريد |
| POST | `/api/auth/resend-verification` | إعادة إرسال رابط التأكيد |
| POST | `/api/auth/forgot-password` | طلب رابط استعادة كلمة المرور |
| POST | `/api/auth/reset-password` | تعيين كلمة مرور جديدة |
| POST | `/api/auth/change-password` | تغيير كلمة المرور (للمستخدم المسجّل) |
| GET | `/api/auth/google` و`/api/auth/google/callback` | الدخول عبر Google |

### 2.3 Cloudinary
- [ ] `lib/cloudinary.ts`: الإعداد من متغيرات البيئة
- [ ] رفع الصور عبر الخادم: `multer` يحفظ الملف في الذاكرة، ثم يُرسل إلى Cloudinary بـ `upload_stream`
- [ ] القيود: الأنواع `jpeg` و`png` و`webp` فقط، والحد الأقصى 5MB، وكل نوع محتوى في مجلد خاص (`phoenix/books`، `phoenix/events`...)
- [ ] عند استبدال صورة أو حذف عنصر تُحذف صورته القديمة من Cloudinary
- [ ] تحسين الصور تلقائياً عند العرض (`f_auto`، `q_auto`، والأحجام المناسبة)
- [ ] رفع صور المكتبة الحقيقية الـ 21 عند توفرها، مكان الصور المؤقتة

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | `/api/admin/uploads` | رفع صورة (للموظفين)، ويرجع `{ url, publicId }` |
| DELETE | `/api/admin/uploads/:publicId` | حذف صورة |

### 2.4 الكتالوج والمحتوى العام

✅ كل النقاط التالية مكتملة ومختبَرة (`tests/catalog.test.ts`). البحث يطابق بدايات الكلمات، فكلمة "درو" تجد "درويش".

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/api/categories` | التصنيفات |
| GET | `/api/books` | الكتب مع البحث (`q`) والتصفية (التصنيف، اللغة، نادر، مُنقَذ، مميز) والترتيب والصفحات |
| GET | `/api/books/:slug` | تفاصيل الكتاب مع نسخه المتاحة |
| GET | `/api/rescued-books` | أرشيف الكتب المُنقَذة (المعتمدة للنشر فقط) |
| GET | `/api/events` و`/api/events/:slug` | الفعاليات |
| GET | `/api/articles` و`/api/articles/:slug` | المقالات (المنشورة فقط) مع التصفية حسب النوع، والبودكاست منها |
| GET | `/api/partners` | الشركاء المعتمدون النشطون |
| GET | `/api/stats` | الإحصائيات العامة |
| GET | `/api/settings/public` | الإعدادات المسموح بعرضها للعامة فقط |

### 2.5 نماذج الزوار (لا تحتاج تسجيل دخول، وعليها rate limit)
- [ ] `POST /api/donations`، `POST /api/volunteers`، `POST /api/partners/inquiries`، `POST /api/contact`
- [ ] الحالة تُفرض من الخادم دائماً (`pending` أو `unread`)، ولا تُقبل من المستخدم
- [ ] حقل مخفي لكشف البوتات (honeypot)

### 2.6 القارئ (يحتاج تسجيل دخول)

| الطريقة | المسار | الوصف |
|---|---|---|
| GET/PATCH | `/api/me/profile` | الملف الشخصي |
| GET | `/api/me/reservations` | حجوزاتي |
| POST | `/api/reservations` | حجز نسخة `{ copyId }` |
| POST | `/api/reservations/:id/cancel` | إلغاء حجز |
| GET | `/api/me/loans` | إعاراتي وسجل الاستعارة |
| POST | `/api/loans/:id/renew` | تجديد إعارة |
| GET/POST/DELETE | `/api/me/favorites` | المفضلة |
| GET | `/api/me/notifications` | الإشعارات |
| PATCH | `/api/me/notifications/:id/read` و`/read-all` | تعليم الإشعارات كمقروءة |
| GET | `/api/me/events` | الفعاليات التي سجلت فيها |
| POST | `/api/events/:id/register` | التسجيل في فعالية |

### 2.7 قواعد العمل (services مع transactions)
ننقلها من دوال SQL في المشروع القديم. كل عملية تُنفَّذ داخل `db.transaction` مع `SELECT ... FOR UPDATE` على الصفوف التي تتغير.

- [ ] **حجز نسخة:** الكتاب موجود وغير مؤرشف، وليس نادراً، والنسخة `available`، وعدد إعارات القارئ النشطة أقل من الحد. بعدها تصبح النسخة `reserved`، ويُنشأ الحجز، ويُرسل إشعار
- [ ] **إلغاء حجز:** من صاحبه أو من موظف، والحجز في حالة قابلة للإلغاء. تعود النسخة `available`
- [ ] **الموافقة على حجز** (موظف): الحالة `pending` ← `approved`، مع إشعار وبريد للقارئ
- [ ] **تسليم الكتاب** (موظف): يُنشأ `loan`، وموعد الإرجاع = اليوم + `borrowing_duration_days`، والنسخة تصبح `loaned`
- [ ] **الإرجاع** (موظف): الإعارة `returned`، والنسخة `available`
- [ ] **التجديد:** الإعارة نشطة، وغير متأخرة، وعدد التجديدات أقل من `max_renewals`، ولا يوجد حجز آخر ينتظر الكتاب نفسه. بعدها يُمدَّد موعد الإرجاع
- [ ] **التسجيل في فعالية:** الفعالية `upcoming`، ولم تمتلئ، والمستخدم غير مسجّل مسبقاً. يزيد عدد المسجلين بشكل آمن مع التزامن
- [ ] **الإحصائيات العامة:** عدد الكتب والكتب المُنقَذة والفعاليات والقراء، مع تخزين مؤقت لدقائق
- [ ] كل عملية إدارية تُسجَّل في `audit_logs` (من فعلها، وماذا، ومتى، والقيم قبل وبعد)

### 2.8 لوحة الإدارة (`requireRole('librarian', 'admin')`)
- [ ] إدارة كاملة (إنشاء وعرض وتعديل وحذف) لـ: التصنيفات، المؤلفين، الكتب، النسخ الورقية، الكتب المُنقَذة، الفعاليات، المقالات والبودكاست، الشركاء
- [ ] الحجوزات: عرض مع تصفية حسب الحالة، موافقة، رفض، تسليم
- [ ] الإعارات: عرض، إرجاع، وتصفية المتأخرة
- [ ] الطلبات الواردة: التبرعات، المتطوعون، طلبات الشراكة، رسائل التواصل، مع تغيير الحالة وإضافة ملاحظات
- [ ] تسجيلات الفعاليات: قائمة المسجلين في كل فعالية
- [ ] تصدير CSV لكل قائمة، مع BOM حتى تظهر العربية صحيحة في Excel
- [ ] لوحة إحصائيات: إعارات هذا الشهر، المتأخرة، الطلبات الجديدة
- [ ] **للمدير فقط** (`requireRole('admin')`): إدارة المستخدمين (بحث، تفعيل وتعطيل، تغيير الأدوار)، وإعدادات الموقع، وسجل التدقيق

### 2.9 البريد الإلكتروني
- [x] `lib/mailer.ts` بـ Nodemailer (Mailpit في التطوير، وSMTP أو Resend في الإنتاج)
- [ ] قوالب بالعربية والإنجليزية: تأكيد البريد، استعادة كلمة المرور، الموافقة على الحجز، تذكير قبل موعد الإرجاع بيومين، تأكيد التسجيل في فعالية، إشعار تأخر الإرجاع

### 2.10 المهام المجدولة (`node-cron`)
- [ ] يومياً: الإعارات التي تجاوزت موعدها تصبح `overdue`، مع إشعار وبريد للقارئ
- [ ] يومياً: إلغاء الحجوزات الموافق عليها التي لم تُستلم خلال مدة محددة (من الإعدادات)، وإعادة النسخة إلى `available`
- [ ] يومياً: إرسال تذكير قبل موعد الإرجاع
- [ ] الفعاليات التي مضى موعدها تصبح `completed`
- [ ] تنظيف الجلسات والرموز المنتهية

**تنتهي المرحلة عندما:** تعمل كل نقاط الوصول وتنجح اختباراتها (المرحلة 5)، ويمكن تجربة كل مسار عبر ملف `api.http` أو Postman.

---

## المرحلة 3: الواجهة (Next.js)

### 3.1 الأساسيات
- [ ] `next-intl` مع روابط `/ar/...` و`/en/...`، والعربية افتراضية. يُضبط `<html lang dir>` حسب اللغة
- [ ] نقل الملفات `bootstrap-custom.css` و`legacy-design.css` و`phoenix-overrides.css` و`styles.css`
- [ ] نقل الخطوط والألوان والوضع الداكن والفاتح (الداكن افتراضي، ويُحفظ الاختيار في كوكي حتى لا تومض الصفحة عند التحميل)
- [ ] نقل مكونات `components/ui/` المطلوبة فقط، مع إضافة `"use client"` حيث يلزم
- [ ] نقل `SiteLayout` (الترويسة والتذييل والقائمة) و`MemoriesRibbon` و`EventHoverCard` و`DemoBadge`
- [ ] نقل النصوص من دالة `t("…","…")` الموجودة داخل الصفحات إلى ملفي `messages/ar.json` و`en.json`
- [ ] `lib/api-client.ts`: دالة `fetch` موحّدة؛ إذا ردّ الخادم بـ 401 تجدّد الجلسة تلقائياً ثم تعيد الطلب
- [ ] للمكونات التي تعمل على الخادم: تمرير الكوكيز إلى Express
- [ ] TanStack Query لصفحات القارئ والإدارة
- [ ] مكوّن `<CloudinaryImage>` فوق `next/image` مع إضافة نطاق Cloudinary في إعدادات `images`
- [ ] صفحات `not-found` و`error` بنفس تصميم المشروع القديم
- [ ] البيانات الوصفية (metadata) لكل صفحة باللغتين، وملفا `sitemap.xml` و`robots.txt`

### 3.2 حماية المسارات
- [ ] `middleware.ts`: إذا لم يكن هناك كوكي جلسة يُحوَّل الزائر من `/reader` و`/admin` إلى `/auth`
- [ ] التحقق الفعلي من الدور يتم في الخادم: صفحة `/admin` تطلب `/api/auth/me`، وإذا لم يكن المستخدم موظفاً تعرض رسالة "لوحة محمية لفريق المكتبة فقط"
- [ ] `AuthProvider` في الواجهة يوفّر `user` و`roles` و`isStaff` و`isAdmin` (بديل `lib/auth.tsx` القديم)

### 3.3 الصفحات (نقل من المشروع القديم)

| الصفحة القديمة | الصفحة الجديدة | طريقة العرض |
|---|---|---|
| `routes/index.tsx` | `app/[locale]/page.tsx` | من الخادم |
| `routes/about.tsx` | `app/[locale]/about/page.tsx` | ثابتة |
| `routes/catalog/index.tsx` | `app/[locale]/catalog/page.tsx` | من الخادم، والبحث والتصفية في الرابط (searchParams) |
| `routes/catalog/$slug.tsx` | `app/[locale]/catalog/[slug]/page.tsx` | من الخادم، وأزرار الحجز والمفضلة تفاعلية في المتصفح |
| `routes/archive.tsx` | `app/[locale]/archive/page.tsx` | من الخادم |
| `routes/events/index.tsx` | `app/[locale]/events/page.tsx` | من الخادم |
| `routes/events/$slug.tsx` | `app/[locale]/events/[slug]/page.tsx` | من الخادم، ونموذج التسجيل تفاعلي |
| `routes/journal.tsx` | `app/[locale]/journal/page.tsx` | من الخادم |
| (جديدة) | `app/[locale]/journal/[slug]/page.tsx` | صفحة المقال الكامل |
| `routes/podcast.tsx` | `app/[locale]/podcast/page.tsx` | من الخادم |
| `routes/support.tsx` | `app/[locale]/support/page.tsx` | النماذج تفاعلية |
| `routes/contact.tsx` | `app/[locale]/contact/page.tsx` | النموذج تفاعلي |
| `routes/auth.tsx` | `app/[locale]/auth/{login,register}/page.tsx` | تفاعلية |
| (جديدة) | `auth/forgot-password`، `auth/reset-password`، `auth/verify-email` | تفاعلية |
| `routes/reader.tsx` | `app/[locale]/reader/...` (الحجوزات، الإعارات، المفضلة، الفعاليات، الإشعارات، الملف الشخصي) | تفاعلية |
| `routes/admin.tsx` | `app/[locale]/admin/...` (انظر 3.4) | تفاعلية |

### 3.4 لوحة الإدارة
- [ ] تخطيط بقائمة جانبية (مكوّن `sidebar` موجود في المشروع القديم)
- [ ] الصفحة الرئيسية: الإحصائيات والمهام العاجلة (حجوزات بانتظار الموافقة، إعارات متأخرة)
- [ ] جدول بيانات قابل لإعادة الاستخدام: بحث، تصفية، صفحات، ترتيب، تصدير CSV
- [ ] نموذج قابل لإعادة الاستخدام لإضافة العناصر وتعديلها، مع حقول عربية وإنجليزية ورافع صور إلى Cloudinary فيه معاينة
- [ ] صفحات: الكتب ونسخها، التصنيفات، المؤلفون، الكتب المُنقَذة، الفعاليات ومسجّلوها، المقالات والبودكاست، الشركاء، الحجوزات، الإعارات، التبرعات، المتطوعون، الرسائل
- [ ] للمدير فقط: المستخدمون والأدوار، الإعدادات، سجل التدقيق

**تنتهي المرحلة عندما:** تعمل كل صفحات المشروع القديم بنفس الشكل باللغتين، ومعها الصفحات الجديدة.

---

## المرحلة 4: الاختبارات

- [ ] **الخادم:** Vitest + Supertest على قاعدة اختبار منفصلة، تُصفَّر قبل كل ملف اختبار
  - [ ] تسجيل الدخول: التسجيل، الدخول، التجديد، كشف إعادة استخدام refresh token، استعادة كلمة المرور
  - [ ] الصلاحيات: القارئ لا يصل إلى `/api/admin/*`، وأمين المكتبة لا يصل إلى إعدادات المدير
  - [ ] الحجز: الكتاب النادر مرفوض، الحد الأقصى للإعارات، **حجزان متزامنان لآخر نسخة ينجح واحد فقط**
  - [ ] التجديد: الحد الأقصى، والإعارة المتأخرة مرفوضة
  - [ ] الفعاليات: السعة الممتلئة، والتسجيل المكرر
  - [ ] النماذج العامة: الحالة تُفرض من الخادم، والقيم الطويلة مرفوضة
- [ ] **الواجهة:** Vitest + Testing Library للمكونات الأساسية (تبديل اللغة، الوضع الداكن، النماذج)
- [ ] **من البداية للنهاية:** Playwright
  - [ ] قارئ يسجّل ← يحجز كتاباً ← موظف يوافق ويسلّم الكتاب ← القارئ يجدد ← الموظف يستلم الكتاب
  - [ ] زائر يرسل طلب تطوع ← يظهر الطلب في لوحة الإدارة
  - [ ] التبديل بين العربية والإنجليزية في الصفحات الرئيسية

---

## المرحلة 5: النشر

- [ ] **قاعدة البيانات:** Neon أو Railway Postgres، مع نسخ احتياطي يومي
- [ ] **الخادم:** Railway أو Render أو VPS (مع `Dockerfile`)
- [ ] **الواجهة:** Vercel، أو على نفس الـ VPS. يجب أن يبقى `/api` على نفس النطاق، عبر rewrites أو reverse proxy
- [ ] **Cloudinary:** حساب الإنتاج، ومجلدات منفصلة عن التطوير
- [ ] **البريد:** نطاق موثَّق بإعدادات SPF وDKIM
- [ ] **Google OAuth:** إضافة رابط الرجوع (callback) الخاص بالإنتاج
- [ ] **CI عبر GitHub Actions:** الفحص (lint)، فحص الأنواع، الاختبارات، البناء، في كل Pull Request
- [ ] تشغيل الترحيلات تلقائياً عند النشر
- [ ] مراقبة الأخطاء (Sentry اختياري) وفحص `/api/health`

---

## 9. متغيرات البيئة

**`apps/api/.env`**
```
NODE_ENV=development
PORT=4000
APP_URL=http://localhost:3000
DATABASE_URL=postgres://phoenix:phoenix@localhost:5432/phoenix
JWT_ACCESS_SECRET=
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL_DAYS=30
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER=phoenix-dev
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
MAIL_FROM="Phoenix Library <no-reply@example.org>"
SEED_ADMIN_EMAIL=
SEED_ADMIN_PASSWORD=
```

**`apps/web/.env`**
```
API_INTERNAL_URL=http://localhost:4000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
```

> لا تُرفع ملفات `.env` إلى Git أبداً. ملفات `.env.example` فقط.

---

## 10. ترتيب التنفيذ

1. المرحلة 0 كاملة
2. المرحلة 1 كاملة
3. من المرحلة 2: الأساسيات (2.1) ثم تسجيل الدخول (2.2) ثم الكتالوج والمحتوى (2.4)
4. من المرحلة 3: الأساسيات (3.1) ثم الصفحات العامة وتسجيل الدخول ← **أول نسخة تعمل من الموقع**
5. نماذج الزوار (2.5) وصفحات الدعم والتواصل
6. القارئ وقواعد العمل (2.6 و2.7) ولوحة القارئ، مع اختباراتها
7. Cloudinary (2.3) ولوحة الإدارة (2.8 و3.4)
8. البريد الإلكتروني والمهام المجدولة (2.9 و2.10)
9. استكمال الاختبارات (المرحلة 4)
10. النشر (المرحلة 5)

---

## 11. ملاحظات من المشروع القديم
- الصور الحالية مؤقتة، والصور الحقيقية الـ 21 يجب الحصول عليها من إدارة المكتبة ورفعها إلى Cloudinary.
- البيانات التجريبية معلَّمة بـ `is_demo`، ويجب أن تبقى ظاهرة بشارة "بيانات تجريبية" في الواجهة.
- بريد التواصل `contact@phoenixlibrary-gaza.org` تجريبي، أما رابط حملة التبرع على Chuffed وحساب Instagram فموصوفان في الكود بأنهما روابط حقيقية.
- ساعات العمل والعنوان التفصيلي بانتظار اعتماد إدارة المكتبة.
