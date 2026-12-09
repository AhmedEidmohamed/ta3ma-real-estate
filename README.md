# طعمه للعقارات

نظام إدارة موارد (ERP) لشركة تطوير عقاري مصرية: المشاريع والوحدات، العملاء، الحجوزات،
العقود وجداول الأقساط، ولوحة تحكم للتحصيل والمتأخرات. الواجهة عربية بالكامل بتخطيط
من اليمين إلى اليسار.

> النسخة الأولى (v1) تغطي العمود الفقري للعمل: البيع والتقسيط والتحصيل.
> راجع قسم «ما لم يتم تنفيذه بعد» في نهاية الملف.

## التشغيل في GitHub Codespace (أمر واحد)

1. من صفحة المستودع على GitHub: **Code ▸ Codespaces ▸ Create codespace on main**.
2. في طرفية الـ Codespace:

   ```bash
   npm install
   npm run dev
   ```

3. افتح تبويب **Ports** واختر المنفذ **5173** ثم **Open in Browser**. هذا هو المنفذ الوحيد
   المطلوب: الواجهة تُخدم عليه، وطلبات `/api` تُمرَّر تلقائياً إلى الخادم على المنفذ 4000.
4. سجّل الدخول: `admin@aqar.local` / `Admin@12345`. يُنشأ المستخدم وبينات تجريبية
   (مشاريع ووحدات وعقود وأقساط) تلقائياً عند أول تشغيل.

للتشغيل محلياً بنفس الطريقة: نفس الأمرين، ثم افتح <http://localhost:5173>.
قاعدة البيانات في التطوير SQLite في `server/data/erp.db`؛ احذف الملف لبداية نظيفة.
للتشغيل على PostgreSQL: صدّر `DATABASE_URL` (و`PGSSL=true` إن كانت القاعدة مُدارة) قبل `npm run dev`.

## المميزات

- **المشاريع**: إضافة مشاريع بعدد وحداتها وحالاتها.
- **الوحدات**: كود، نوع، مساحة، سعر، دور، عدد غرف، وحالة (متاحة / محجوزة / مبيعة)،
  مع تصفية حسب المشروع والحالة وبحث بالكود أو اسم المشروع.
- **العملاء**: الاسم والهاتف والبريد والملاحظات.
- **الحجوزات**: حجز وحدة لعميل بمبلغ حجز وتاريخ انتهاء، وإلغاء الحجز.
- **العقود**: إنشاء عقد من حجز أو مباشرة، بإجمالي سعر ودفعة مقدمة وعدد أشهر وتاريخ بداية،
  ويتم توليد جدول الأقساط تلقائياً (آخر قسط يستوعب فرق التقريب).
- **التحصيل**: تسجيل سداد كامل أو جزئي لكل قسط، مع حالة القسط (مسدد / جزئي / مستحق / متأخر).
- **لوحة التحكم**: إجمالي الوحدات وتوزيعها، قيمة العقود، المحصل، المتبقي، المتأخرات،
  الأقساط المستحقة قريباً، وأحدث العقود.
- **الحالات تتحرك تلقائياً**: الحجز يحوّل الوحدة إلى «محجوزة»، والعقد يحوّلها إلى «مبيعة»
  ويحوّل الحجز إلى «تم التعاقد». إلغاء الحجز يعيد الوحدة «متاحة».

## المستخدمون والصلاحيات

نظام بصلاحيتين فقط:

| الصلاحية | يستطيع | لا يستطيع |
| --- | --- | --- |
| **مدير النظام** (`admin`) | كل شيء: البيانات، إدارة المستخدمين، الحذف | — |
| **مستخدم** (`user`) | العمل اليومي: المشاريع، الوحدات، العملاء، الحجوزات، العقود، التحصيل | إدارة المستخدمين، حذف السجلات، تغيير الصلاحيات |

- شاشة **المستخدمون** تظهر لمدير النظام فقط: إضافة مستخدم، تعديل بياناته، تغيير كلمة المرور،
  إيقاف/تنشيط الحساب. الحساب الموقوف لا يستطيع الدخول، وأي جلسة مفتوحة له تُرفض فوراً.
- الحماية على الخادم (`server/src/lib/auth.ts`) وليست في الواجهة فقط: مسارات `/api/users`
  محجوبة عن غير المدير، وطلبات الحذف تُرفض لغير المدير.
- لا يمكن إيقاف حسابك الحالي، ولا إزالة صلاحية المدير عن آخر حساب مدير نشط.
- حسابات البداية تُزرع من متغيرات البيئة عند الإقلاع:
  - `ADMIN_EMAIL` / `ADMIN_PASSWORD` (مدير النظام)
  - `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` / `DEMO_USER_NAME` (حساب مستخدم تجريبي)
  في التطوير الافتراضي: `admin@aqar.local` / `Admin@12345` و `user@aqar.local` / `User@12345`.
  في الإنتاج لا يُنشأ حساب المستخدم التجريبي إلا إذا ضبطت `DEMO_USER_PASSWORD`، حتى لا يوجد
  على الموقع المنشور حساب بكلمة مرور معروفة.

## التقنيات

| الطبقة | التقنية |
| --- | --- |
| الخادم | Node.js + TypeScript + Express (REST) |
| قاعدة البيانات | Knex + SQLite (تطوير) / PostgreSQL (إنتاج) مع Migrations حقيقية |
| الواجهة | React 18 + TypeScript + Vite |
| المصادقة | JWT + bcrypt (مستخدم مدير واحد) |

## التشغيل السريع

المتطلب الوحيد: Node.js 20 أو أحدث.

```bash
# 1) تثبيت الحزم
npm run install:all

# 2) إعداد قاعدة البيانات + مستخدم المدير
cp server/.env.example server/.env
npm run setup

# 3) تشغيل الخادم (نافذة طرفية أولى)
npm run dev:api        # http://localhost:4000

# 4) تشغيل الواجهة (نافذة طرفية ثانية)
npm run dev:web        # http://localhost:5173
```

بيانات الدخول الافتراضية (من `server/.env`):

```
admin@aqar.local / Admin@12345
```

بيانات تجريبية عربية جاهزة (مشاريع ووحدات وعملاء وعقود وأقساط):

```bash
npm run demo
```

## متغيرات البيئة

كل الإعدادات في `server/.env`:

```
DATABASE_URL=sqlite://./data/erp.db
PORT=4000
CORS_ORIGIN=http://localhost:5173
JWT_SECRET=change-this-to-a-long-random-string
JWT_EXPIRES_IN=12h
ADMIN_EMAIL=admin@aqar.local
ADMIN_PASSWORD=Admin@12345
ADMIN_NAME=مدير النظام
```

### التحويل إلى PostgreSQL

غيّر سطراً واحداً فقط، ثم شغّل الـ migrations من جديد:

```bash
DATABASE_URL=postgres://erp:erp@localhost:5432/erp npm run setup
```

لا يوجد أي كود خاص بمحرك قاعدة بيانات داخل التطبيق: الاختيار يتم في `server/src/db/knex.ts`
حسب شكل `DATABASE_URL`.

## بنية المشروع

```
erp/
├── server/                 # REST API
│   ├── src/
│   │   ├── config.ts
│   │   ├── app.ts          # Express app + المسارات
│   │   ├── index.ts        # نقطة التشغيل
│   │   ├── db/
│   │   │   ├── knex.ts     # اتصال SQLite/PostgreSQL
│   │   │   ├── migrate.ts  # تشغيل الـ migrations
│   │   │   ├── seed.ts     # مستخدم المدير
│   │   │   └── migrations/ # 001_initial_schema.ts
│   │   ├── lib/            # auth, errors, dates, money, serializers
│   │   └── routes/         # auth, projects, units, customers, reservations, contracts, dashboard
│   └── .env.example
├── client/                 # React admin (RTL)
│   └── src/
│       ├── pages/          # Login, Dashboard, Projects, Units, Customers, Reservations, Contracts, ContractDetail
│       ├── components/     # Layout, ui
│       ├── api.ts          # عميل REST + أنواع البيانات + تنسيق الأرقام والتواريخ
│       └── styles.css
└── scripts/
    ├── demo-data.mjs       # بيانات تجريبية
    └── smoke-test.mjs      # اختبار شامل للـ API (31 تحقق)
```

## واجهات الـ API

كل المسارات تحت `/api` وتحتاج ترويسة `Authorization: Bearer <token>` ما عدا تسجيل الدخول.

| الطريقة | المسار | الوظيفة |
| --- | --- | --- |
| POST | `/auth/login` | تسجيل الدخول وإرجاع توكن |
| GET | `/auth/me` | بيانات المستخدم الحالي |
| GET | `/dashboard` | أرقام لوحة التحكم |
| GET/POST | `/projects` | عرض/إضافة مشروع |
| GET/PATCH | `/projects/:id` | تفاصيل/تعديل مشروع |
| GET/POST | `/units` | عرض (مع `projectId` و`status` و`search`) / إضافة وحدة |
| GET/PATCH | `/units/:id` | تفاصيل/تعديل وحدة |
| GET/POST | `/customers` | عرض (مع `search`) / إضافة عميل |
| GET/PATCH | `/customers/:id` | تفاصيل العميل مع حجوزاته وعقوده |
| GET/POST | `/reservations` | عرض (مع `status`) / إنشاء حجز |
| POST | `/reservations/:id/cancel` | إلغاء حجز |
| GET/POST | `/contracts` | عرض/إنشاء عقد (مع توليد الأقساط) |
| GET | `/contracts/:id` | تفاصيل العقد مع جدول الأقساط |
| POST | `/contracts/:id/installments/:installmentId/pay` | تسجيل سداد (كامل أو جزئي) |

## قواعد العمل المطبقة

1. لا يمكن حجز وحدة إلا إذا كانت «متاحة».
2. إنشاء العقد يحوّل الوحدة إلى «مبيعة» والحجز إلى «تم التعاقد».
3. إجمالي الأقساط = إجمالي السعر − الدفعة المقدمة، موزعة بالتساوي، وآخر قسط يستوعب فرق التقريب.
4. أول قسط يستحق بعد شهر من تاريخ بداية العقد.
5. القسط يعتبر «متأخراً» إذا تجاوز تاريخ استحقاقه ولم يُسدد بالكامل.
6. لا يمكن سداد أكثر من المتبقي على القسط.
7. `المحصل` = المقدمات + الأقساط المسددة (كلياً أو جزئياً).

## الاختبار

```bash
# شغّل الخادم أولاً في نافذة أخرى
npm run test:api
```

السكربت ينشئ مشاريع ووحدات وعملاء وحجوزات وعقوداً حقيقية ويتحقق من 31 حالة:
الصلاحيات، منع تكرار كود الوحدة، تحول حالات الوحدات، صحة جدول الأقساط، السداد الجزئي،
المتأخرات، والتصفية، وأرقام لوحة التحكم.

## ما لم يتم تنفيذه بعد

- صلاحيات وأدوار متعددة (النسخة الحالية: مستخدم مدير واحد).
- إدارة عدة فروع أو شركات في نفس النظام.
- تقارير قابلة للتصدير (PDF/Excel) وطباعة العقود.
- ربط الأقساط بالخزينة أو الفواتير أو ضريبة القيمة المضافة.
- سجل تدقيق (audit log) لكل تعديل.
- إشعارات واتساب/بريد تلقائية قبل موعد القسط.
- رفع مستندات العقود.
- اختبارات وحدة (unit tests) آلية للواجهة.

## Deployment: database TLS

The server verifies the managed Postgres certificate. `server/src/db/knex.ts` strips `sslmode`
from `DATABASE_URL` so the connection-string parser cannot decide TLS policy, then connects with
`rejectUnauthorized: true` and the provider's project CA:

- `PG_CA_CERT_PATH` names a CA file when the provider gives you one.
- Otherwise `server/certs/aiven-project-ca.pem` is used (the Aiven project CA for this deployment).
- With no CA file the connection still verifies against Node's own trust store.

If the provider rotates its CA, download the new one and replace that file.
