import { useCallback, useEffect, useRef, useState } from 'react'
import { getCategories } from '../../entities/catalog/api'
import type { Category } from '../../entities/catalog/model'
import { listPoints } from '../../entities/point/api'
import {
  kindLabels, pointStatusLabels, type Point, type PointFilterStatus, type PointKind,
} from '../../entities/point/model'
import { Button } from '../../shared/ui/Button'
import { Header } from '../../widgets/header/Header'
import { PointInfo } from './PointInfo'
import { PointMap } from './PointMap'
import './map.css'

const RADIUS_OPTIONS = [2, 5, 10, 25]
const STATUS_OPTIONS: PointFilterStatus[] = ['open', 'temporarily_closed', 'closed', 'needs_review']

interface Filters {
  q: string
  categoryId: string
  kind: '' | PointKind
  canGive: boolean
  status: '' | PointFilterStatus
  radiusKm: string // действует только после определения местоположения
}
const EMPTY: Filters = { q: '', categoryId: '', kind: '', canGive: false, status: '', radiusKm: '' }

const GEO_ERRORS: Record<number, string> = {
  1: 'Доступ к геолокации запрещён. Найдите пункт по названию или адресу.',
  2: 'Не удалось определить местоположение. Найдите пункт по названию или адресу.',
  3: 'Определение местоположения заняло слишком много времени. Найдите пункт по названию или адресу.',
}

// Карта и список пунктов с фильтрами (US-LOC-01, AC-LOC-01..03). Геолокация — только по кнопке;
// без неё работает поиск по названию и адресу.
export function MapPage() {
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [debouncedQ, setDebouncedQ] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [geoMessage, setGeoMessage] = useState('')
  const [points, setPoints] = useState<Point[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const lastRequest = useRef(0)
  const itemRefs = useRef(new Map<number, HTMLLIElement>())

  useEffect(() => {
    document.title = 'Пункты на карте — Добрый Шкаф'
    getCategories().then(setCategories).catch(() => setCategories([]))
    return () => { document.title = 'Добрый Шкаф' }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(filters.q.trim()), 350)
    return () => clearTimeout(t)
  }, [filters.q])

  useEffect(() => {
    const id = ++lastRequest.current
    setStatus('loading')
    setError('')
    listPoints({
      q: debouncedQ || undefined,
      categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
      kind: filters.kind || undefined,
      canGive: filters.canGive || undefined,
      status: filters.status || undefined,
      lat: userPos?.lat,
      lng: userPos?.lng,
      radiusKm: userPos && filters.radiusKm ? Number(filters.radiusKm) : undefined,
    })
      .then((res) => {
        if (id !== lastRequest.current) return
        setPoints(res.items)
        setStatus('ready')
        setSelectedId((cur) => (cur !== null && res.items.some((p) => p.id === cur) ? cur : null))
      })
      .catch((e: unknown) => {
        if (id !== lastRequest.current) return
        setError(e instanceof Error ? e.message : 'Не удалось загрузить пункты.')
        setStatus('error')
      })
  }, [debouncedQ, filters.categoryId, filters.kind, filters.canGive, filters.status, filters.radiusKm, userPos, reloadKey])

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value }))

  const locate = useCallback(() => {
    setGeoMessage('')
    if (!navigator.geolocation) {
      setGeoMessage('Браузер не поддерживает геолокацию. Найдите пункт по названию или адресу.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setFilters((f) => ({ ...f, radiusKm: f.radiusKm || '10' }))
      },
      (err) => {
        setLocating(false)
        setGeoMessage(GEO_ERRORS[err.code] ?? GEO_ERRORS[2])
      },
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    )
  }, [])

  const reset = () => { setFilters(EMPTY); setDebouncedQ(''); setUserPos(null); setGeoMessage('') }

  // Выбор пункта в списке или на карте; в списке прокручиваем к выбранной карточке
  const select = useCallback((id: number) => {
    setSelectedId(id)
    requestAnimationFrame(() => itemRefs.current.get(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }, [])

  const isFiltered = JSON.stringify(filters) !== JSON.stringify(EMPTY) || userPos !== null

  return (
    <>
      <Header />
      <main className="container mappage">
        <h1>Пункты приёма и обмена</h1>

        <div className="catalog__filters">
          <input
            type="search" className="catalog__search" placeholder="Название или адрес: «Московская», «Аистёнок»"
            aria-label="Поиск пункта" maxLength={100} value={filters.q} onChange={(e) => set('q', e.target.value)}
          />
          <select aria-label="Категория вещей" value={filters.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Любые вещи</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Формат" value={filters.kind} onChange={(e) => set('kind', e.target.value as Filters['kind'])}>
            <option value="">Любой формат</option>
            {(Object.keys(kindLabels) as PointKind[]).map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
          </select>
          <select aria-label="Статус" value={filters.status} onChange={(e) => set('status', e.target.value as Filters['status'])}>
            <option value="">Любой статус</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{pointStatusLabels[s]}</option>)}
          </select>
          <label className="mappage__check">
            <input type="checkbox" checked={filters.canGive} onChange={(e) => set('canGive', e.target.checked)} />
            Можно забрать вещи
          </label>
        </div>

        <div className="catalog__filters">
          <Button variant="soft" icon="pin" onClick={locate} disabled={locating}>
            {locating ? 'Определяем…' : userPos ? 'Обновить местоположение' : 'Рядом со мной'}
          </Button>
          {userPos && (
            <label className="nearby__field">
              <span className="muted">в радиусе</span>
              <select value={filters.radiusKm} onChange={(e) => set('radiusKm', e.target.value)}>
                <option value="">любом</option>
                {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{r} км</option>)}
              </select>
            </label>
          )}
          {isFiltered && <Button variant="outline" onClick={reset}>Сбросить</Button>}
          {status === 'ready' && <span className="muted">Найдено: {points.length}</span>}
        </div>
        {geoMessage && <p className="field__err" role="alert">{geoMessage}</p>}

        <div className="mappage__grid">
          <div className="mappage__list">
            {status === 'loading' && points.length === 0 && <p className="muted" role="status">Загружаем пункты…</p>}
            {status === 'error' && (
              <div className="card pad" role="alert">
                <p>{error}</p>
                <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Повторить</Button>
              </div>
            )}
            {status === 'ready' && points.length === 0 && (
              <div className="card pad">
                <h3>Пунктов не найдено</h3>
                <p className="muted">
                  {userPos && filters.radiusKm
                    ? 'В этом радиусе пунктов нет — расширьте радиус или снимите часть фильтров.'
                    : 'Попробуйте другой запрос или снимите часть фильтров.'}
                </p>
                <Button variant="outline" onClick={reset}>Сбросить фильтры</Button>
              </div>
            )}
            <ul className={status === 'loading' ? 'is-stale' : undefined}>
              {points.map((p) => {
                const selected = p.id === selectedId
                return (
                  <li key={p.id} ref={(el) => { if (el) itemRefs.current.set(p.id, el); else itemRefs.current.delete(p.id) }}>
                    <article className={`card pointcard${selected ? ' is-selected' : ''}`}>
                      <button
                        type="button" className="pointcard__head" aria-expanded={selected}
                        onClick={() => (selected ? setSelectedId(null) : select(p.id))}
                      >
                        <span className={`dot dot--${p.status}`} aria-hidden="true" />
                        <span className="pointcard__title">
                          <strong>{p.name}</strong>
                          <span className="muted">
                            {p.address}
                            {p.distanceKm !== undefined && ` · ${p.distanceKm.toString().replace('.', ',')} км`}
                          </span>
                        </span>
                      </button>
                      <div className="pointcard__tags">
                        <span className="tag">{kindLabels[p.kind]}</span>
                        {p.canGive && <span className="tag">Можно забрать</span>}
                        {p.status !== 'open' && <span className={`tag tag--${p.status}`}>{pointStatusLabels[p.status]}</span>}
                        {p.isTest && <span className="tag tag--test">Тестовый</span>}
                      </div>
                      {selected && <PointInfo point={p} />}
                    </article>
                  </li>
                )
              })}
            </ul>
          </div>
          <PointMap points={points} selectedId={selectedId} onSelect={select} userPos={userPos} />
        </div>
      </main>
    </>
  )
}
