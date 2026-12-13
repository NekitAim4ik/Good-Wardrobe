// Уточняет координаты пунктов по адресу через геокодер OpenStreetMap (Nominatim).
// Запуск: npm run db:geocode-points   (нужен интернет; ~1 секунда на пункт, так требуют правила сервиса)
// Обрабатываются только пункты с geoVerified = false. Найденные координаты сохраняются и помечаются
// проверенными; если адрес не найден или результат далеко от Екатеринбурга — пункт остаётся как есть.
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const CITY = 'Екатеринбург'
const CITY_CENTER = { lat: 56.8389, lng: 60.6057 }
const MAX_DISTANCE_KM = 40
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

// «ул. Московская, 25А (на тротуаре)» → «ул. Московская, 25А»: пояснение в скобках геокодеру мешает
const cleanAddress = (address: string) => address.replace(/\s*\(.*\)\s*$/, '').trim()

async function main() {
  const points = await prisma.point.findMany({ where: { geoVerified: false, isTest: false } })
  console.log(`Пунктов с приблизительными координатами: ${points.length}`)
  for (const p of points) {
    const q = `${CITY}, ${cleanAddress(p.address)}`
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ru&q=${encodeURIComponent(q)}`
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'dobry-shkaf-student-project/0.1' } })
      const found = (await res.json()) as { lat: string; lon: string }[]
      if (!res.ok || found.length === 0) {
        console.log(`— не найден: ${q}`)
      } else {
        const lat = Number(found[0].lat)
        const lng = Number(found[0].lon)
        if (distanceKm(CITY_CENTER, { lat, lng }) > MAX_DISTANCE_KM) {
          console.log(`— результат далеко от города, пропускаю: ${q}`)
        } else {
          await prisma.point.update({ where: { id: p.id }, data: { lat, lng, geoVerified: true } })
          console.log(`✓ ${q} → ${lat.toFixed(5)}, ${lng.toFixed(5)}`)
        }
      }
    } catch (e) {
      console.log(`— ошибка запроса для ${q}: ${e instanceof Error ? e.message : e}`)
    }
    await sleep(1100)
  }
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect())
