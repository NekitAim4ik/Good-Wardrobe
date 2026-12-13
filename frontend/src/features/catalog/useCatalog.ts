import { useCallback, useEffect, useRef, useState } from 'react'
import { listItems } from '../../entities/item/api'
import type { ItemCardData } from '../../entities/item/model'

export interface CatalogFilters {
  q: string
  categoryId: string
  condition: string
  transferFormat: string
  districtId: string
  period: '' | '7' | '30' // за сколько дней показывать
  sort: 'new' | 'old'
}

export const EMPTY_FILTERS: CatalogFilters = {
  q: '', categoryId: '', condition: '', transferFormat: '', districtId: '', period: '', sort: 'new',
}

const PAGE_SIZE = 12

type Status = 'loading' | 'ready' | 'error'

// Каталог на главной: поиск (с задержкой, чтобы не слать запрос на каждую букву) и фильтры.
// Первая страница заменяет список, «Показать ещё» добавляет следующую.
export function useCatalog() {
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS)
  const [searchText, setSearchText] = useState('') // то, что реально ушло в запрос
  const [items, setItems] = useState<ItemCardData[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const lastRequest = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => setSearchText(filters.q.trim()), 350)
    return () => clearTimeout(t)
  }, [filters.q])

  const query = useCallback((pageNumber: number) => ({
    q: searchText || undefined,
    categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
    condition: filters.condition || undefined,
    transferFormat: filters.transferFormat || undefined,
    districtId: filters.districtId ? Number(filters.districtId) : undefined,
    publishedAfter: filters.period
      ? new Date(Date.now() - Number(filters.period) * 24 * 60 * 60 * 1000).toISOString()
      : undefined,
    sort: filters.sort,
    page: pageNumber,
    limit: PAGE_SIZE,
  }), [searchText, filters.categoryId, filters.condition, filters.transferFormat, filters.districtId, filters.period, filters.sort])

  // Любое изменение условий — запрос первой страницы. Номер запроса отсекает ответы устаревших запросов.
  useEffect(() => {
    const id = ++lastRequest.current
    setStatus('loading')
    setError('')
    setLoadingMore(false)
    listItems(query(1))
      .then((res) => {
        if (id !== lastRequest.current) return
        setItems(res.items)
        setTotal(res.total)
        setPage(1)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (id !== lastRequest.current) return
        setError(e instanceof Error ? e.message : 'Не удалось загрузить каталог.')
        setStatus('error')
      })
  }, [query, reloadKey])

  const loadMore = useCallback(() => {
    const id = ++lastRequest.current
    setLoadingMore(true)
    listItems(query(page + 1))
      .then((res) => {
        if (id !== lastRequest.current) return
        // Пока листали, список мог сдвинуться: дубли отбрасываем
        setItems((prev) => [...prev, ...res.items.filter((n) => !prev.some((p) => p.id === n.id))])
        setTotal(res.total)
        setPage(res.page)
      })
      .catch((e: unknown) => {
        if (id !== lastRequest.current) return
        setError(e instanceof Error ? e.message : 'Не удалось загрузить ещё.')
      })
      .finally(() => { if (id === lastRequest.current) setLoadingMore(false) })
  }, [query, page])

  const setFilter = useCallback(<K extends keyof CatalogFilters>(key: K, value: CatalogFilters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }))
  }, [])
  const reset = useCallback(() => { setFilters(EMPTY_FILTERS); setSearchText('') }, [])
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  const isFiltered = JSON.stringify({ ...filters, sort: 'new' }) !== JSON.stringify({ ...EMPTY_FILTERS })

  return { filters, setFilter, reset, retry, items, total, status, error, loadingMore, loadMore, hasMore: items.length < total, isFiltered }
}
