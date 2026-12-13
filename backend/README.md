# Backend «Добрый Шкаф»

NestJS + PostgreSQL + Prisma. Сейчас реализован модуль **auth** (регистрация, вход, обновление и завершение сессии, роли).

## Требования
- Node.js 20+
- PostgreSQL 14+ (локально или облачный, например Neon/Supabase). Docker пока не нужен.

## Запуск
```bash
cd backend
npm install
cp .env.example .env        # заполните DATABASE_URL и JWT_ACCESS_SECRET (подсказка внутри файла)
npm run db:migrate          # создаст таблицы (при первом запуске спросит имя миграции, например init)
npm run start:dev           # http://localhost:3000/api
```
Фронтенд (`cd frontend && npm run dev`) обращается к `/api/...` через прокси Vite, поэтому cookie работают без настройки CORS.

## API (префикс `/api`)
| Метод и путь | Доступ | Что делает |
|---|---|---|
| `POST /auth/register` | открыт | `{ name, email, password, role? }` → `{ user, accessToken }` + cookie |
| `POST /auth/login` | открыт | `{ email, password, remember? }` → `{ user, accessToken }` + cookie |
| `POST /auth/refresh` | cookie | выдаёт новый access-токен и новый refresh-cookie |
| `POST /auth/logout` | открыт | гасит refresh-токен, очищает cookie (204) |
| `GET /auth/me` | Bearer | `{ user }` текущего пользователя |

Ошибки: `400` — не прошла валидация (`message` — список строк), `401` — неверные данные или сессия истекла,
`409` — почта занята (`{ message, field: "email" }`), `429` — слишком много запросов.
`role` при регистрации: `user` (по умолчанию), `volunteer`, `organizer`. Роль `admin` выдаётся только вручную в БД.

Проверка из терминала:
```bash
curl -i -c jar.txt -H "Content-Type: application/json" \
  -d '{"name":"Анна Соколова","email":"anna@example.ru","password":"qwerty123"}' \
  http://localhost:3000/api/auth/register
curl -b jar.txt -X POST http://localhost:3000/api/auth/refresh
```

## Как устроена безопасность
- **Пароли** — argon2id, в БД только хеш. При несуществующей почте проверка идёт против хеша-пустышки, чтобы время ответа не выдавало, есть ли аккаунт.
- **Access-токен** — JWT (HS256), 15 минут, клиент держит его в памяти и шлёт в `Authorization: Bearer`. В нём `sub` и `role`.
- **Refresh-токен** — случайная строка в httpOnly-cookie (`path=/api/auth`, `SameSite=Lax`, `Secure` в production). В БД лежит только SHA-256-хеш.
- **Ротация**: каждый refresh выдаёт новый токен, старый гасится. Повторное использование погашенного токена (позже 10 секунд) гасит все сессии пользователя.
- **«Запомнить меня»**: с галочкой cookie живёт `REFRESH_TTL_DAYS` дней, без — до закрытия браузера (на сервере максимум сутки).
- **Защищено всё по умолчанию**: глобальные guard'ы требуют токен везде, кроме маршрутов с `@Public()`. Для ролей — `@Roles('organizer', 'admin')`.
- **Лимиты**: 60 запросов в минуту с IP на всё, 5 в минуту на регистрацию и вход.
- Входные данные валидируются, лишние поля отклоняются (нельзя передать `role: "admin"` или `points`).

## Как подключён фронтенд
- `frontend/src/shared/api/http.ts` — клиент: `fetch('/api/...', { credentials: 'include' })`, access-токен хранится в памяти.
- `frontend/src/entities/user/api.ts` — `register`, `login`, `refresh`, `logout`.
- `AuthProvider` при загрузке страницы вызывает `POST /api/auth/refresh`: успех — пользователь вошёл, 401 — гость.
- Параллельные вызовы `refresh` объединены в один запрос (две вкладки, StrictMode, несколько запросов с 401).
- Ошибка `409` содержит `field: "email"` — форма подсвечивает это поле.

## Вещи (items)
Схема БД, DTO и автоматы состояний — `docs/data-model.md`. Чтобы применить схему:
```bash
cd backend && npm install
npx prisma migrate dev --create-only --name items
# вставьте в конец созданного migration.sql содержимое prisma/sql/items_constraints.sql
npm run db:migrate
npm run db:seed        # категории, коэффициенты, тестовый город (районы — с координатами для «Вещей рядом»)
```

| Метод и путь | Доступ | Что делает |
|---|---|---|
| `GET /categories` | открыт | категории; `requiresWeight: true` — вес вещей обязателен |
| `GET /districts` | открыт | города и районы |
| `POST /uploads` | вход | загрузка фото (`multipart/form-data`, поле `file`; JPEG/PNG/WebP до 5 МБ) → `{ key, url }` |
| `GET /items` | открыт | каталог опубликованных вещей: `q, categoryId, condition, transferFormat, districtId, source, publishedAfter, sort, page, limit` |
| `GET /items/nearby` | открыт | «Вещи рядом»: `lat`+`lng` (геолокация) **или** `districtId` (район вручную), `radiusKm` (0,5–100, по умолчанию 10), `categoryId, transferFormat, source, page, limit`. Ответ: `{ items[{…карточка, distanceKm}], page, limit, total, radiusKm, origin }`, сначала ближайшие. С токеном свои вещи скрываются |
| `GET /items/mine` | вход | мои объявления во всех статусах |
| `GET /items/:id` | открыт | карточка; с токеном в ответе есть `viewer` (можно ли написать автору, есть ли уже диалог) |
| `POST /items` | вход | создать объявление (`photoKeys` — ключи из `/uploads`, от 1 до 5) |
| `PATCH /items/:id` | автор / admin | изменить поля |
| `POST /items/:id/visibility` | автор | `{ "hidden": true }` — скрыть, `false` — вернуть в каталог |
| `DELETE /items/:id` | автор / admin | удалить (мягко: запись остаётся для истории) |
| `POST /deals` | вход | «Написать автору»: `{ itemId, message }` → `{ id, status, created }`; если открытая сделка уже есть, вернёт её (`created: false`) |
| `GET /deals` | вход | мои сделки: `role` (giver/receiver), `status`, `page`, `limit`; с последним сообщением и числом непрочитанных |
| `GET /deals/:id` | участник | сделка; `actions` — какие кнопки показать этому участнику |
| `GET /deals/:id/messages` | участник | чат: без `after` — последние сообщения, с `after=<id>` — только новые; помечает прочитанными |
| `POST /deals/:id/messages` | участник | отправить сообщение (пока сделка не закрыта) |
| `POST /deals/:id/accept` | автор | «Договорились»: вещь резервируется; `{ meetingAt?, meetingNote? }` |
| `POST /deals/:id/handover` | автор | «Я передал(а)» |
| `POST /deals/:id/confirm` | получатель | «Я получил(а)»: сделка завершена, вещь закрыта, считается эко-эффект |
| `POST /deals/:id/review` | участник | отзыв о собеседнике после завершённой сделки: `{ rating: 1..5, text? }` → обновлённая сделка; второй отзыв от того же участника — `409` |
| `POST /items/:id/reports` | вход | жалоба на объявление: `{ reason, comment?, dealId? }` → `{ id, created }`; повторная открытая жалоба от того же человека не создаёт дубль; на своё объявление — `400` |
| `POST /deals/:id/cancel` | участник | отмена: `{ reason, comment? }`; зарезервированная вещь возвращается в каталог |

Ошибки проверки приходят с `field` (например `weightKg`, `photoKeys`), чтобы форма подсветила нужное поле.
Скрытые и отклонённые объявления видит только автор и администратор. По вещи с незавершённой сделкой нельзя менять категорию, количество и вес, а также удалять её.

Проверка из терминала (токен — из ответа `/auth/login`):
```bash
curl http://localhost:3000/api/categories
curl -H "Authorization: Bearer $TOKEN" -F "file=@photo.jpg" http://localhost:3000/api/uploads
curl -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Детская куртка","description":"Куртка на рост 110, чистая","categoryId":1,"condition":"good","transferFormat":"gift","districtId":1,"photoKeys":["<key>"]}' \
  http://localhost:3000/api/items
curl "http://localhost:3000/api/items?q=куртка"
```

## Пункты, кабинет организатора и смены
Все пути с префиксом `/api`. «staff» — организатор или назначенный волонтёр пункта, «organizer» — организатор (и admin).

| Маршрут | Кто | Что делает |
|---|---|---|
| `GET /points` | открыт | карта и список: `q` (название/адрес), `categoryId`, `kind` (charity/container/exchange), `canGive`, `status`, `lat`+`lng`, `radiusKm`. С координатами — расстояния и сортировка от ближних |
| `GET /points/:id` | открыт | карточка пункта (скрытые «на проверке» не отдаются) |
| `GET /my/points` | вход | пункты, где вы работаете (admin — все) |
| `GET /points/:id/inventory` | staff | склад (`includeEmpty=true` — и выданное) |
| `POST /points/:id/intake` | staff | приём: `{ requestId, donorEmail?, comment?, lines[{categoryId,title,condition,quantity,weightKg?}] }`; с `donorEmail` в балльном пункте начисляется 1 балл за вещь |
| `POST /points/:id/issue` | staff | выдача: `{ requestId, recipientEmail?, lines[{inventoryItemId,quantity}] }`; за баллы — списывается `issueCostPoints` за вещь, баланс не уходит в минус |
| `POST /points/:id/writeoff` | organizer | списание с причиной |
| `GET /points/:id/operations` | staff | журнал операций (`type`, `page`) |
| `GET /points/:id/report` | organizer | отчёт за период (`from`, `to`) |
| `GET/POST/DELETE /points/:id/staff` | organizer | команда: организатор добавляет волонтёров по почте, организаторов назначает admin |
| `POST /points/:id/shifts`, `GET /points/:id/shifts` | organizer | создать смену; смены пункта со списком записавшихся (`past=true` — прошедшие) |
| `POST /shifts/:id/cancel` | organizer | отменить смену до начала; записавшимся создаётся уведомление |
| `POST /shifts/:id/signups/:signupId/attendance` | organizer | `{ present }`: «был» начисляет Добро-баллы |
| `GET /shifts`, `GET /shifts/mine` | вход | ближайшие смены и мои записи |
| `POST /shifts/:id/signup`, `POST /shifts/:id/signup/cancel` | волонтёр | записаться / отменить запись (не позже чем за 2 ч до начала) |

Правила:
- **Идемпотентность.** `requestId` в приёме/выдаче/списании генерирует форма. Повтор с тем же id возвращает прежнюю операцию и ничего не начисляет второй раз (AC-PTS-02).
- **Баллы.** За приём: 1 балл за вещь (`POINTS_PER_ITEM`), только если пункт `pointsEnabled` и указана почта сдающего; нельзя начислить самому себе. Выдача за баллы — `Point.issueCostPoints` за вещь, меняется только в БД/админом (BR-PTS-02).
- **Добро-баллы.** 1 за каждый полный час смены (смена — от 1 до 12 часов). Участие отмечается после начала смены; повторная отметка не начисляет второй раз (ключ `shift_signup:<id>:volunteer_shift`). Записаться могут только пользователи с ролью `volunteer`; места защищены блокировкой строки смены.
- **Права.** Сотрудник работает только с назначенными пунктами (BR-ORG-01), проверка на сервере (`PointAccessService`).
- **Координаты пунктов** из документа приблизительные (`geoVerified=false`): `npm run db:geocode-points` уточняет их по адресу через OpenStreetMap и помечает проверенными.

### После обновления
```bash
npx prisma migrate dev --create-only --name points_cabinet
# вставьте содержимое prisma/sql/points_constraints.sql в конец созданного migration.sql
npm run db:migrate
SEED_DEMO=true npm run db:seed      # пункты + демо-аккаунты organizer.demo@example.com / volunteer.demo@example.com (пароль demo12345)
npm run db:geocode-points           # по желанию: уточнить координаты пунктов
```
Во фронтенде: `npm install` (добавлен `leaflet`).

## Структура
```
prisma/schema.prisma        модели User и RefreshToken
src/config/env.ts           проверка .env при старте
src/prisma/                 подключение к БД
src/users/                  доступ к пользователям
src/items/ src/catalog/ src/uploads/   вещи, справочники, загрузка фото
src/points/ src/cabinet/ src/shifts/   пункты и карта, кабинет организатора, волонтёрские смены
src/auth/                   контроллер, сервисы, DTO, guard'ы, декораторы
```

## Что не сделано
Автотесты, подтверждение почты, восстановление пароля, управление сессиями («выйти на всех устройствах» есть внутри `TokensService.revokeAll`, но без маршрута).

## Вещи рядом
- У `District` есть `lat`/`lng` — центр района. Расстояние считается формулой гаверсинуса в PostgreSQL **до центра района вещи**, а не до адреса автора (BR-LIST-02): в ответе оно округлено до 0,1 км, на фронте показывается как «≈ 1,2 км».
- Вещи районов без координат в «рядом» не попадают; в `GET /districts` у района есть флаг `hasGeo`.
- Геолокация запрашивается на фронте только по нажатию кнопки; координаты не сохраняются ни на сервере, ни в браузере. Без разрешения работает выбор района (FR-MAP-05, AC-LOC-03).
- Ошибки: `400` с `field` — не передан центр поиска (`districtId`), передана только одна координата, района нет или у него нет координат.
- После обновления: `npx prisma migrate dev --name district_geo`, затем `npm run db:seed` (допишет координаты тестовым районам).

## Баллы за P2P-передачу
- При подтверждении получения (`POST /deals/:id/confirm`) у получателя списывается 1 балл, у отдающего начисляется 1. Обе операции пишутся в журнал `PointsEntry` с ключами `deal:<id>:p2p_give` / `deal:<id>:p2p_receive` (повтор невозможен) в той же транзакции, что и завершение сделки.
- Автор не может нажать «Договорились», если у получателя нет балла (`409`); списание при подтверждении дополнительно условное — баланс не уходит в минус.
- В `GET /deals/:id` поле `pointsDelta` — сколько баллов получил/потерял текущий участник (`null` — баллов не было).
- Политика включается переменной `P2P_POINTS_ENABLED` (по умолчанию `true`, ТЗ 3.4: «настройка может быть выключена»). При `false` сделки завершаются без баллов и без проверки баланса.
- Новый пользователь стартует с 0 баллов, поэтому получить вещь по P2P он сможет только после того, как сам что-то отдаст (или после начисления вручную). Для проверки: `UPDATE "User" SET points = 3 WHERE email = '...';`
