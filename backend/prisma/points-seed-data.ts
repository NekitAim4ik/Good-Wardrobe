// Пункты приёма и обмена вещей Екатеринбурга. Источник — документ «Пункты обмена и приёма вещей для
// интерактивной карты» (10 пунктов); 11-й — тестовый «Добрый шкаф», на котором можно проверить кабинет
// организатора (приём, выдача, баллы, смены). Тестовый пункт помечен isTest (FR-MAP-02, FR-ADM-08).
//
// ВАЖНО: координаты пунктов из документа ПРИБЛИЗИТЕЛЬНЫЕ (geoVerified: false) — в документе только адреса.
// Уточнить автоматически: npm run db:geocode-points (геокодер OpenStreetMap, нужен интернет).
import type { PointKind } from '@prisma/client'

export interface PointSeed {
  name: string
  kind: PointKind
  address: string
  lat: number
  lng: number
  hoursText: string
  phone?: string
  website?: string
  canAccept: boolean
  acceptsAll?: boolean
  categorySlugs?: string[] // категории каталога, которые принимает пункт (если не acceptsAll)
  acceptedNote: string
  acceptRules?: string
  canGive: boolean
  giveConditions?: string
  pointsEnabled?: boolean
  isTest?: boolean
}

const CONTAINER_HOURS_24 = 'Круглосуточно'
const CONTAINER_HOURS_DAY = 'Ежедневно с 10:00 до 22:00'
const CONTAINER_PHONE = '+7-922-222-68-52 (понедельник–пятница с 10:00 до 18:00)'
const CONTAINER_ACCEPTED = 'Одежду и текстиль в любом состоянии, обувь и аксессуары — только в хорошем состоянии.'
const CONTAINER_RULES = 'Постирать и полностью высушить, сложить в пакет и завязать ему ручки.'
const CONTAINER_CATEGORIES = ['clothes', 'textile', 'home-textile', 'shoes', 'bags']

const container = (
  street: string, lat: number, lng: number, hours: string, place = '',
): PointSeed => ({
  name: `Контейнер «Вещь добра», ${street}`,
  kind: 'container',
  address: `${street}${place ? ` (${place})` : ''}`,
  lat, lng,
  hoursText: hours,
  phone: CONTAINER_PHONE,
  website: 'veshd.ru',
  canAccept: true,
  categorySlugs: CONTAINER_CATEGORIES,
  acceptedNote: CONTAINER_ACCEPTED,
  acceptRules: CONTAINER_RULES,
  canGive: false,
})

export const POINTS: PointSeed[] = [
  {
    name: 'Благотворительная организация «Аистёнок»',
    kind: 'charity',
    address: 'ул. Московская, 25А',
    lat: 56.8330, lng: 60.6100,
    hoursText: 'Понедельник–пятница с 9:00 до 18:00',
    phone: '+7-343-371-47-35',
    website: 'aistenok.org',
    canAccept: true,
    categorySlugs: ['clothes', 'shoes', 'toys-sports', 'other'],
    acceptedNote: 'Детские и женские вещи, обувь, игрушки, канцтовары, подгузники всех размеров, влажные салфетки, детское питание, каши и смеси.',
    acceptRules: 'Вещи должны быть чистыми и целыми.',
    canGive: true,
    giveConditions: 'Забирать вещи можно.',
  },
  {
    name: 'Православная служба Милосердия',
    kind: 'charity',
    address: 'ул. Фучика, 3',
    lat: 56.8010, lng: 60.5960,
    hoursText: 'Понедельник–пятница с 10:00 до 18:00, перерыв 13:00–15:00',
    phone: '+7-343-317-12-23',
    website: 'sdat-veschi.ru',
    canAccept: true,
    acceptsAll: true,
    acceptedNote: 'Любые вещи, средства гигиены, продукты питания.',
    acceptRules: 'Вещи должны быть чистыми и целыми.',
    canGive: true,
    giveConditions: 'По предварительной записи по телефону +7-343-317-12-23 и при предоставлении документов, подтверждающих статус.',
  },
  {
    name: 'Центр социальной помощи семье и детям «Каравелла»',
    kind: 'charity',
    address: 'ул. Московская, 68',
    lat: 56.8230, lng: 60.5780,
    hoursText: 'Понедельник–четверг с 9:00 до 18:00, перерыв 13:00–13:48; пятница с 9:00 до 17:00, перерыв 13:00–13:48',
    phone: '+7-343-212-75-92, +7-343-212-74-78',
    website: 'zabota077.msp.midural.ru',
    canAccept: true,
    categorySlugs: ['clothes', 'appliances', 'small-appliances', 'other'],
    acceptedNote: 'Детскую и взрослую одежду, работающую бытовую технику, лекарства.',
    acceptRules: 'Вещи должны быть чистыми и целыми.',
    canGive: true,
    giveConditions: 'При предоставлении документов, подтверждающих статус.',
  },
  container('ул. Малышева, 42', 56.8350, 60.6040, CONTAINER_HOURS_24, 'на тротуаре'),
  container('ул. Владимира Высоцкого, 5', 56.7880, 60.5380, CONTAINER_HOURS_24, 'у «Офиса продаж» ЖК Парк Каменные палатки'),
  container('ул. Блюхера, 45', 56.8130, 60.6090, CONTAINER_HOURS_24, 'на тротуаре'),
  container('ул. Репина, 94', 56.8070, 60.5480, CONTAINER_HOURS_DAY),
  container('ул. Московская, 249', 56.8100, 60.5300, CONTAINER_HOURS_24, 'на тротуаре'),
  container('ул. Радищева, 6А', 56.8290, 60.5990, CONTAINER_HOURS_DAY),
  container('ул. Луначарского, 77', 56.8275, 60.6010, CONTAINER_HOURS_24, 'на тротуаре'),
  {
    name: 'Тестовый «Добрый шкаф» (демо)',
    kind: 'exchange',
    address: 'ул. Ленина, 1 (тестовый адрес)',
    lat: 56.8389, lng: 60.6057,
    hoursText: 'Ежедневно с 10:00 до 20:00 (тестовые данные)',
    canAccept: true,
    acceptsAll: true,
    acceptedNote: 'Любые чистые и целые вещи. Тестовый пункт для проверки приёма, выдачи, баллов и смен.',
    acceptRules: 'Вещи должны быть чистыми и целыми.',
    canGive: true,
    giveConditions: 'Выдача за баллы: 1 вещь — 1 балл.',
    pointsEnabled: true,
    isTest: true,
  },
]
