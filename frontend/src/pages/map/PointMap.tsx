import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import type { Point, PointStatus } from '../../entities/point/model'
import './map.css'

const EKATERINBURG: L.LatLngExpression = [56.8389, 60.6057]
const TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ERRORS_BEFORE_WARNING = 4

// Маркер-капля: цвет зависит от статуса пункта (FR-MAP-06), выбранный увеличен
const pin = (status: PointStatus, selected: boolean) =>
  L.divIcon({
    className: `pin pin--${status}${selected ? ' pin--selected' : ''}`,
    html: '<span></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
  })

interface Props {
  points: Point[]
  selectedId: number | null
  onSelect: (id: number) => void
  userPos: { lat: number; lng: number } | null
}

// Интерактивная карта на Leaflet + OpenStreetMap. Если плитки карты не грузятся, показывается подсказка:
// список пунктов рядом работает независимо от карты (NFR-AVAIL-01).
export function PointMap({ points, selectedId, onSelect, userPos }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef(new Map<number, L.Marker>())
  const userMarker = useRef<L.CircleMarker | null>(null)
  const selectedRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const tileErrors = useRef(0)
  const [tilesFailed, setTilesFailed] = useState(false)

  selectedRef.current = selectedId
  onSelectRef.current = onSelect

  // Создание карты — один раз
  useEffect(() => {
    if (!box.current) return
    const instance = L.map(box.current, { zoomControl: true }).setView(EKATERINBURG, 11)
    const tiles = L.tileLayer(TILES_URL, {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(instance)
    tiles.on('tileerror', () => {
      tileErrors.current += 1
      if (tileErrors.current >= TILE_ERRORS_BEFORE_WARNING) setTilesFailed(true)
    })
    tiles.on('tileload', () => {
      if (tileErrors.current > 0) { tileErrors.current = 0; setTilesFailed(false) }
    })
    map.current = instance
    const markerMap = markers.current
    return () => {
      instance.remove()
      map.current = null
      markerMap.clear()
      userMarker.current = null
    }
  }, [])

  // Маркеры пунктов: пересоздаются при смене списка (фильтры), карта подгоняется под них
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    markers.current.forEach((m) => m.remove())
    markers.current.clear()

    for (const p of points) {
      const marker = L.marker([p.lat, p.lng], { icon: pin(p.status, p.id === selectedRef.current), keyboard: true, title: p.name })
        .on('click', () => onSelectRef.current(p.id))
        .addTo(instance)
      // Подпись создаём как DOM-элемент с textContent: название не должно трактоваться как HTML
      const label = document.createElement('span')
      label.textContent = p.name
      marker.bindTooltip(label, { direction: 'top', offset: [0, -30] })
      markers.current.set(p.id, marker)
    }

    const coords: L.LatLngExpression[] = points.map((p) => [p.lat, p.lng])
    if (coords.length > 0) instance.fitBounds(L.latLngBounds(coords), { padding: [40, 40], maxZoom: 15 })
  }, [points])

  // Выбор пункта: подсвечиваем маркер и центрируем карту
  useEffect(() => {
    const instance = map.current
    markers.current.forEach((marker, id) => {
      const point = points.find((p) => p.id === id)
      if (point) marker.setIcon(pin(point.status, id === selectedId))
    })
    const chosen = points.find((p) => p.id === selectedId)
    if (instance && chosen) instance.panTo([chosen.lat, chosen.lng], { animate: true })
    // points намеренно не в зависимостях: смена списка обрабатывается эффектом выше
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  // Положение пользователя (только если он сам разрешил геолокацию)
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    userMarker.current?.remove()
    userMarker.current = null
    if (userPos) {
      userMarker.current = L.circleMarker([userPos.lat, userPos.lng], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#2b6cb0', fillOpacity: 1,
      }).addTo(instance).bindTooltip('Вы здесь')
    }
  }, [userPos])

  return (
    <div className="pointmap">
      <div ref={box} className="pointmap__canvas" role="region" aria-label="Карта пунктов" />
      {tilesFailed && (
        <div className="pointmap__warn" role="status">
          Карта не загрузилась — проверьте подключение. Список пунктов слева работает без карты.
        </div>
      )}
    </div>
  )
}
