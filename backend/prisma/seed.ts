// Первичное наполнение справочников: npm run db:seed (можно запускать повторно — дубли не создаются).
// Категории и коэффициенты — стартовые значения из раздела 3.4 ТЗ (округлённые, для MVP).
import { PrismaClient } from '@prisma/client'
import * as argon2 from 'argon2'
import { POINTS } from './points-seed-data'

const prisma = new PrismaClient()

// [slug, название, примеры, m кг/шт. (null — нет нормативной массы), k кг CO₂e/кг]
const CATEGORIES: [string, string, string, number | null, number][] = [
  ['clothes', 'Одежда', 'Футболки, брюки, куртки, свитера', 0.3, 10.5],
  ['shoes', 'Обувь', 'Кроссовки, ботинки, туфли', 0.43, 4.2],
  ['textile', 'Текстиль', 'Постельное бельё, шторы, ковры, ткани', 1.0, 10.0],
  ['bags', 'Сумки и аксессуары', 'Рюкзаки, сумки, чемоданы', 0.3, 8.5],
  ['furniture', 'Мебель', 'Столы, стулья, шкафы, диваны', 15.0, 3.2],
  ['appliances', 'Бытовая техника', 'Холодильники, стиральные машины, плиты, микроволновки', 32.5, 5.0],
  ['small-appliances', 'Мелкие электроприборы', 'Чайники, фены, тостеры, утюги, пылесосы', 0.5, 5.0],
  ['electronics', 'Компьютеры и электроника', 'Ноутбуки, компьютеры, мониторы, планшеты, периферия', 0.75, 71.5],
  ['home-textile', 'Домашний текстиль', 'Подушки, одеяла, покрывала', 0.33, 17.0],
  ['glassware', 'Стеклянные изделия', 'Стаканы, посуда, вазы', 0.28, 0.5],
  ['ceramics', 'Керамика', 'Тарелки, кружки, керамическая посуда', 0.36, 0.5],
  ['metal-cookware', 'Металлическая посуда', 'Кастрюли, сковородки, столовые приборы', 0.28, 4.0],
  ['toys-sports', 'Игрушки и спортивные товары', 'Игрушки, спортивный инвентарь, настольные игры', 0.25, 2.5],
  ['books', 'Книги и печатная продукция', 'Книги, журналы, учебники', 0.25, 14.5],
  ['media', 'Музыка и видео', 'Диски, музыкальные носители, видеоматериалы', 0.19, 4.0],
  ['plastic', 'Пластиковые изделия', 'Пластиковые контейнеры, предметы быта', 0.2, 3.0],
  ['rubber', 'Резиновые изделия', 'Резиновые предметы, изделия из резины', null, 2.0],
  ['tools', 'Инструменты', 'Ручной инструмент, металлические инструменты', 1.5, 4.0],
  ['garden', 'Садовая техника и оборудование', 'Газонокосилки, садовые инструменты', 5.0, 5.0],
  ['wooden', 'Деревянные изделия', 'Деревянные предметы, пиломатериалы', 12.5, 0.5],
  ['ferrous', 'Изделия из чёрных металлов', 'Металлические предметы', 1.0, 2.0],
  ['non-ferrous', 'Изделия из цветных металлов', 'Алюминиевые и медные изделия', null, 4.5],
  ['other', 'Прочие товары', 'Вещи, не подходящие под остальные категории', 5.5, 1.5],
]

const COEFFICIENTS_SOURCE = 'ТЗ «Добрый шкаф» v1.0, раздел 3.4 (стартовые значения для MVP)'
const COEFFICIENTS_VALID_FROM = new Date('2026-01-01T00:00:00Z')

// Пункты: повторный запуск обновляет тексты, но не затирает уточнённые (geoVerified) координаты
async function seedPoints() {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } })
  const idBySlug = new Map(categories.map((c) => [c.slug, c.id]))

  for (const p of POINTS) {
    const categoryIds = (p.categorySlugs ?? []).map((slug) => {
      const id = idBySlug.get(slug)
      if (!id) throw new Error(`В справочнике нет категории «${slug}» (пункт «${p.name}»)`)
      return { id }
    })
    const data = {
      name: p.name,
      kind: p.kind,
      address: p.address,
      hoursText: p.hoursText,
      phone: p.phone ?? null,
      website: p.website ?? null,
      canAccept: p.canAccept,
      acceptsAllCategories: p.acceptsAll ?? false,
      acceptedNote: p.acceptedNote,
      acceptRules: p.acceptRules ?? null,
      canGive: p.canGive,
      giveConditions: p.giveConditions ?? null,
      pointsEnabled: p.pointsEnabled ?? false,
      isTest: p.isTest ?? false,
    }
    const existing = await prisma.point.findFirst({ where: { name: p.name, address: p.address } })
    if (!existing) {
      await prisma.point.create({ data: { ...data, lat: p.lat, lng: p.lng, categories: { connect: categoryIds } } })
    } else {
      await prisma.point.update({
        where: { id: existing.id },
        data: { ...data, ...(existing.geoVerified ? {} : { lat: p.lat, lng: p.lng }), categories: { set: categoryIds } },
      })
    }
  }
}

// Демо-аккаунты для проверки кабинета: только при SEED_DEMO=true и не в production
async function seedDemoStaff() {
  if (process.env.NODE_ENV === 'production') throw new Error('SEED_DEMO нельзя использовать в production')
  const point = await prisma.point.findFirst({ where: { isTest: true, kind: 'exchange' } })
  if (!point) return
  const passwordHash = await argon2.hash('demo12345')
  const demo = [
    { email: 'organizer.demo@example.com', name: 'Организатор Демо', role: 'organizer' as const },
    { email: 'volunteer.demo@example.com', name: 'Волонтёр Демо', role: 'volunteer' as const },
  ]
  const users = []
  for (const d of demo) {
    users.push(await prisma.user.upsert({ where: { email: d.email }, update: {}, create: { ...d, passwordHash } }))
  }
  const [organizer, volunteer] = users
  await prisma.pointStaff.upsert({
    where: { pointId_userId: { pointId: point.id, userId: organizer.id } },
    update: {}, create: { pointId: point.id, userId: organizer.id, role: 'organizer' },
  })
  await prisma.pointStaff.upsert({
    where: { pointId_userId: { pointId: point.id, userId: volunteer.id } },
    update: {}, create: { pointId: point.id, userId: volunteer.id, role: 'volunteer' },
  })
  // Две ближайшие смены, если у тестового пункта их ещё нет
  if ((await prisma.shift.count({ where: { pointId: point.id } })) === 0) {
    const day = 24 * 60 * 60 * 1000
    const at = (daysAhead: number, hour: number) => {
      const d = new Date(Date.now() + daysAhead * day)
      d.setHours(hour, 0, 0, 0)
      return d
    }
    await prisma.shift.createMany({
      data: [
        { pointId: point.id, startsAt: at(1, 10), endsAt: at(1, 14), capacity: 3, tasks: 'Приём и сортировка вещей', createdById: organizer.id },
        { pointId: point.id, startsAt: at(3, 12), endsAt: at(3, 16), capacity: 2, tasks: 'Выдача вещей и работа с очередью', createdById: organizer.id },
      ],
    })
  }
  console.log('Демо-аккаунты (пароль demo12345): organizer.demo@example.com, volunteer.demo@example.com')
}

async function main() {
  for (const [index, [slug, name, examples, avgMassKg, co2PerKg]] of CATEGORIES.entries()) {
    const category = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { slug, name, examples, sortOrder: index },
    })
    await prisma.ecoCoefficient.upsert({
      where: { categoryId_version: { categoryId: category.id, version: 1 } },
      update: {}, // существующие версии не меняем: новое значение — новая версия
      create: {
        categoryId: category.id,
        version: 1,
        avgMassKg,
        co2PerKg,
        source: COEFFICIENTS_SOURCE,
        validFrom: COEFFICIENTS_VALID_FROM,
      },
    })
  }

  // Екатеринбург: 8 внутригородских районов. Координаты — ПРИБЛИЗИТЕЛЬНЫЕ центры районов (нужны только для
  // «Вещей рядом»); при желании уточните по карте. Это справочник (FR-ADM-03): правится через БД/админку.
  const city = await prisma.city.upsert({
    where: { name: 'Екатеринбург' },
    update: {},
    create: { name: 'Екатеринбург' },
  })
  const DISTRICTS: [string, number, number][] = [
    ['Академический', 56.7800, 60.5350],
    ['Верх-Исетский', 56.8330, 60.5300],
    ['Железнодорожный', 56.8650, 60.6150],
    ['Кировский', 56.8250, 60.6650],
    ['Ленинский', 56.8389, 60.6057],
    ['Октябрьский', 56.8050, 60.6300],
    ['Орджоникидзевский', 56.8950, 60.6150],
    ['Чкаловский', 56.7600, 60.6200],
  ]
  for (const [name, lat, lng] of DISTRICTS) {
    await prisma.district.upsert({
      where: { cityId_name: { cityId: city.id, name } },
      update: { lat, lng }, // повторный запуск сида дописывает координаты уже созданным районам
      create: { cityId: city.id, name, lat, lng },
    })
  }
  await seedPoints()
  if (process.env.SEED_DEMO === 'true') await seedDemoStaff()

  console.log(`Готово: категорий ${CATEGORIES.length}, версия коэффициентов 1, Екатеринбург: ${DISTRICTS.length} районов.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
