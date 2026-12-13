import { Link } from 'react-router-dom'
import { conditionLabels, formatLabels, type ItemCardData } from './model'

// Расстояние — до центра района, поэтому «≈» и округление: точнее мы не знаем (и не должны, BR-LIST-02)
export function distanceLabel(km: number): string {
  if (km < 0.2) return 'Совсем рядом'
  return `≈ ${km.toString().replace('.', ',')} км`
}

// distanceKm есть только у «Вещей рядом»; в каталоге расстояния нет
export function ItemCard({ item }: { item: ItemCardData & { distanceKm?: number } }) {
  const where = item.source === 'point' ? 'В пункте' : 'Напрямую'
  return (
    <article className="card item">
      <Link to={`/items/${item.id}`} className="item__img" tabIndex={-1} aria-hidden="true">
        {item.coverUrl ? <img src={item.coverUrl} alt="" loading="lazy" /> : <span>Фото</span>}
      </Link>
      <div className="item__body">
        <span className="tag">{formatLabels[item.transferFormat]}</span>
        <h3>{item.title}</h3>
        <p>{where} · {item.district.name}{item.distanceKm !== undefined && ` · ${distanceLabel(item.distanceKm)}`}</p>
        <p className="muted">{item.category.name} · {conditionLabels[item.condition]}</p>
        <Link to={`/items/${item.id}`} className="btn btn--outline">Подробнее</Link>
      </div>
    </article>
  )
}
