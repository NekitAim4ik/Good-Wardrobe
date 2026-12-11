import { useCallback, useEffect, useRef, useState } from 'react'
import { getNearbyItems } from '../../entities/item/api'
import type { NearbyOrigin, NearbyPage } from '../../entities/item/model'

export const RADIUS_OPTIONS = [2, 5, 10, 25, 50] as const

// В localStorage сохраняем только выбранный район (id). Координаты пользователя нигде не храним:
// они живут в памяти страницы, а геолокацию запрашиваем только по нажатию кнопки (FR-MAP-05).
const DISTRICT_KEY = 'nearby:districtId'

function readSavedDistrict(): number | null {
  try {
    const value = Number(localStorage.getItem(DISTRICT_KEY))
    return Number.isInteger(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

function saveDistrict(id: number | null) {
  try {
    if (id === null) localStorage.removeItem(DISTRICT_KEY)
    else localStorage.setItem(DISTRICT_KEY, String(id))
  } catch {
    /* приватный режим: просто не запоминаем */
  }
}

type Status = 'idle' | 'loading' | 'ready' | 'error'

const GEO_ERRORS: Record<number, string> = {
  1: 'Доступ к геолокации запрещён. Выберите район вручную.',
  2: 'Не удалось определить местоположение. Выберите район вручную.',
  3: 'Определение местоположения заняло слишком много времени. Выберите район вручную.',
}

export function useNearby() {
  const [origin, setOrigin] = useState<NearbyOrigin | null>(() => {
    const id = readSavedDistrict()
    return id ? { kind: 'district', districtId: id } : null
  })
  const [radiusKm, setRadiusKm] = useState<number>(10)
  const [status, setStatus] = useState<Status>(origin ? 'loading' : 'idle')
  const [data, setData] = useState<NearbyPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [geoMessage, setGeoMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const lastRequest = useRef(0)

  // Загрузка при смене точки, радиуса или по кнопке «Повторить».
  // Номер запроса защищает от гонки: ответ устаревшего запроса игнорируется.
  useEffect(() => {
    if (!origin) return
    const id = ++lastRequest.current
    setStatus('loading')
    setError(null)
    getNearbyItems(origin, radiusKm)
      .then((page) => {
        if (id !== lastRequest.current) return
        setData(page)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (id !== lastRequest.current) return
        setError(e instanceof Error ? e.message : 'Не удалось загрузить вещи.')
        setStatus('error')
      })
  }, [origin, radiusKm, reloadKey])

  const locateMe = useCallback(() => {
    setGeoMessage(null)
    if (!navigator.geolocation) {
      setGeoMessage('Браузер не поддерживает геолокацию. Выберите район вручную.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setOrigin({ kind: 'coords', lat: pos.coords.latitude, lng: pos.coords.longitude })
      },
      (err) => {
        setLocating(false)
        setGeoMessage(GEO_ERRORS[err.code] ?? GEO_ERRORS[2])
      },
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    )
  }, [])

  const chooseDistrict = useCallback((districtId: number | null) => {
    setGeoMessage(null)
    if (districtId === null) return
    saveDistrict(districtId)
    setOrigin({ kind: 'district', districtId })
  }, [])

  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  return { origin, radiusKm, setRadiusKm, status, data, error, locating, geoMessage, locateMe, chooseDistrict, retry }
}
