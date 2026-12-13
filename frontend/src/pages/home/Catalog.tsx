import { useEffect, useState } from 'react'
import { getCategories, getDistricts } from '../../entities/catalog/api'
import type { Category, City } from '../../entities/catalog/model'
import { ItemCard } from '../../entities/item/ItemCard'
import { conditionLabels, formatLabels, type ItemCondition, type TransferFormat } from '../../entities/item/model'
import { useCatalog } from '../../features/catalog/useCatalog'
import { useGiveItem } from '../../features/give-item/useGiveItem'
import { Button } from '../../shared/ui/Button'

// Каталог на главной: настоящие объявления (GET /items) с поиском и фильтрами (FR-LIST-04)
export function Catalog() {
  const catalog = useCatalog()
  const giveItem = useGiveItem()
  const [categories, setCategories] = useState<Category[]>([])
  const [cities, setCities] = useState<City[]>([])
  const { filters, setFilter, status, items } = catalog

  // Справочники нужны только для списков фильтров; без них поиск по тексту всё равно работает
  useEffect(() => {
    getCategories().then(setCategories).catch(() => setCategories([]))
    getDistricts().then(setCities).catch(() => setCities([]))
  }, [])

  return (
    <section id="catalog" className="container section">
      <div className="section__head">
        <h2>Каталог вещей</h2>
        {status === 'ready' && <span className="muted">Найдено: {catalog.total}</span>}
      </div>

      <div className="catalog__filters">
        <input
          type="search"
          className="catalog__search"
          placeholder="Поиск: куртка, коляска, книги…"
          aria-label="Поиск по каталогу"
          maxLength={100}
          value={filters.q}
          onChange={(e) => setFilter('q', e.target.value)}
        />
        <select aria-label="Категория" value={filters.categoryId} onChange={(e) => setFilter('categoryId', e.target.value)}>
          <option value="">Все категории</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Район" value={filters.districtId} onChange={(e) => setFilter('districtId', e.target.value)}>
          <option value="">Все районы</option>
          {cities.map((c) => (
            <optgroup key={c.id} label={c.name}>
              {c.districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </optgroup>
          ))}
        </select>
        <select aria-label="Состояние" value={filters.condition} onChange={(e) => setFilter('condition', e.target.value)}>
          <option value="">Любое состояние</option>
          {(Object.keys(conditionLabels) as ItemCondition[]).map((c) => <option key={c} value={c}>{conditionLabels[c]}</option>)}
        </select>
        <select aria-label="Формат передачи" value={filters.transferFormat} onChange={(e) => setFilter('transferFormat', e.target.value)}>
          <option value="">Даром и обмен</option>
          {(Object.keys(formatLabels) as TransferFormat[]).map((f) => <option key={f} value={f}>{formatLabels[f]}</option>)}
        </select>
        <select aria-label="Дата публикации" value={filters.period} onChange={(e) => setFilter('period', e.target.value as typeof filters.period)}>
          <option value="">За всё время</option>
          <option value="7">За 7 дней</option>
          <option value="30">За 30 дней</option>
        </select>
        <select aria-label="Сортировка" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value as 'new' | 'old')}>
          <option value="new">Сначала новые</option>
          <option value="old">Сначала старые</option>
        </select>
        {catalog.isFiltered && <Button variant="outline" onClick={catalog.reset}>Сбросить</Button>}
      </div>

      {status === 'loading' && items.length === 0 && <p className="muted catalog__state" aria-live="polite">Загружаем вещи…</p>}

      {status === 'error' && (
        <div className="card pad catalog__state" role="alert">
          <p>{catalog.error}</p>
          <Button variant="outline" onClick={catalog.retry}>Повторить</Button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="card pad catalog__state">
          <h3>{catalog.isFiltered ? 'Ничего не нашлось' : 'Пока нет объявлений'}</h3>
          <p className="muted">
            {catalog.isFiltered
              ? 'Попробуйте изменить запрос или сбросить фильтры.'
              : 'Станьте первым — отдайте вещь, которая ещё может пригодиться.'}
          </p>
          {catalog.isFiltered
            ? <Button variant="outline" onClick={catalog.reset}>Сбросить фильтры</Button>
            : <Button icon="plus" onClick={giveItem}>Отдать вещь</Button>}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className={`grid-4${status === 'loading' ? ' is-stale' : ''}`}>
            {items.map((i) => <ItemCard key={i.id} item={i} />)}
          </div>
          {catalog.hasMore && (
            <div className="catalog__more">
              <Button variant="outline" onClick={catalog.loadMore} disabled={catalog.loadingMore}>
                {catalog.loadingMore ? 'Загружаем…' : 'Показать ещё'}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
