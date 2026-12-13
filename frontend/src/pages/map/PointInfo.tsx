import { kindLabels, pointStatusLabels, type Point } from '../../entities/point/model'

// Показываем ссылку, только если в поле действительно адрес сайта: данные приходят из справочника
const SAFE_SITE = /^[\w.-]+\.[a-z]{2,}(\/[\w\-./?=&%]*)?$/i

// Подробная карточка пункта: адрес, часы работы, контакты, принимаемые вещи, условия (FR-MAP-03)
export function PointInfo({ point }: { point: Point }) {
  const site = point.website && SAFE_SITE.test(point.website) ? point.website : null
  const osm = `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}`
  return (
    <dl className="pointinfo">
      <dt>Адрес</dt>
      <dd>
        {point.address}
        {!point.geoVerified && <span className="muted pointinfo__note"> · расположение на карте приблизительное</span>}
      </dd>

      <dt>Режим работы</dt>
      <dd>{point.hoursText}</dd>

      {(point.phone || site) && <dt>Контакты</dt>}
      {(point.phone || site) && (
        <dd>
          {point.phone}
          {point.phone && site && <br />}
          {site && <a href={`https://${site}`} target="_blank" rel="noopener noreferrer">{site}</a>}
        </dd>
      )}

      <dt>Что принимают</dt>
      <dd>
        {!point.canAccept && 'Вещи не принимает.'}
        {point.canAccept && point.acceptsAllCategories && 'Любые вещи. '}
        {point.canAccept && point.acceptedNote}
        {point.canAccept && !point.acceptsAllCategories && point.categories.length > 0 && (
          <span className="pointinfo__chips">
            {point.categories.map((c) => <span key={c.id} className="tag">{c.name}</span>)}
          </span>
        )}
      </dd>

      {point.acceptRules && <dt>Правила сдачи</dt>}
      {point.acceptRules && <dd>{point.acceptRules}</dd>}

      <dt>Получить вещи</dt>
      <dd>{point.canGive ? (point.giveConditions ?? 'Можно.') : 'Нельзя — только приём.'}</dd>

      {point.pointsEnabled && <dt>Баллы</dt>}
      {point.pointsEnabled && (
        <dd>За сдачу — 1 балл за вещь. За получение — {point.issueCostPoints} за вещь.</dd>
      )}

      <dd className="pointinfo__links">
        <span className="muted">{kindLabels[point.kind]} · {pointStatusLabels[point.status]}</span>
        <a href={osm} target="_blank" rel="noopener noreferrer">Открыть в OpenStreetMap</a>
      </dd>
    </dl>
  )
}
