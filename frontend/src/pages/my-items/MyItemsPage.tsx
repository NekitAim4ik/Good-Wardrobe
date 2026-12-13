import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { deleteItem, listMyItems, setItemHidden } from '../../entities/item/api'
import { conditionLabels, formatLabels, statusLabels, type ItemCardData, type ItemStatus } from '../../entities/item/model'
import { useAuth } from '../../features/auth/AuthContext'
import { useGiveItem } from '../../features/give-item/useGiveItem'
import { Button } from '../../shared/ui/Button'
import { Header } from '../../widgets/header/Header'
import '../deal/deal.css'
import '../item/item.css'
import './my-items.css'

// Подсказки к статусам, в которых действия недоступны (правила — на сервере, здесь только объяснение)
const LOCKED_NOTES: Partial<Record<ItemStatus, string>> = {
  reserved: 'Вещь зарезервирована под сделку. Чтобы изменить или скрыть её, сначала завершите или отмените сделку.',
  transferred: 'Вещь передана — объявление закрыто.',
  rejected: 'Отклонено модератором.',
}

export function MyItemsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const giveItem = useGiveItem()
  const [items, setItems] = useState<ItemCardData[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    setItems(null)
    setError('')
    listMyItems(1)
      .then((res) => { if (alive) { setItems(res.items); setTotal(res.total); setPage(1) } })
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Не удалось загрузить объявления.'))
    return () => { alive = false }
  }, [user?.id])

  const loadMore = useCallback(async () => {
    setLoadingMore(true)
    try {
      const res = await listMyItems(page + 1)
      setItems((prev) => [...(prev ?? []), ...res.items.filter((n) => !(prev ?? []).some((p) => p.id === n.id))])
      setTotal(res.total)
      setPage(res.page)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить ещё.')
    } finally {
      setLoadingMore(false)
    }
  }, [page])

  useEffect(() => {
    document.title = 'Мои объявления — Добрый Шкаф'
    return () => { document.title = 'Добрый Шкаф' }
  }, [])

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  // Любое действие: ошибка сервера («вещь зарезервирована», «есть незавершённая сделка») показывается у своей строки
  async function run(id: number, action: () => Promise<void>) {
    setBusyId(id)
    setRowError(null)
    try {
      await action()
    } catch (e) {
      setRowError({ id, message: e instanceof Error ? e.message : 'Не удалось выполнить действие.' })
    } finally {
      setBusyId(null)
      setConfirmId(null)
    }
  }

  const toggleHidden = (item: ItemCardData) => run(item.id, async () => {
    const updated = await setItemHidden(item.id, item.status === 'published')
    setItems((prev) => prev?.map((i) => (i.id === item.id ? { ...i, status: updated.status } : i)) ?? null)
  })

  const remove = (item: ItemCardData) => run(item.id, async () => {
    await deleteItem(item.id)
    setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? null)
    setTotal((t) => Math.max(0, t - 1))
  })

  return (
    <>
      <Header />
      <main className="container dealpage">
        <div className="myitems__head">
          <h1 style={{ fontSize: 28 }}>Мои объявления</h1>
          <Button icon="plus" onClick={giveItem}>Отдать вещь</Button>
        </div>

        {error && <div className="alert" role="alert">{error}</div>}
        {!items && !error && <p className="muted" role="status">Загрузка…</p>}
        {items && items.length === 0 && (
          <div className="card pad">
            <h3>Объявлений пока нет</h3>
            <p className="muted">Отдайте вещь, которая ещё может пригодиться, — она найдёт нового владельца.</p>
          </div>
        )}

        {items && items.length > 0 && (
          <ul className="deals__list">
            {items.map((item) => {
              const editable = item.status === 'published' || item.status === 'hidden'
              const busy = busyId === item.id
              const note = LOCKED_NOTES[item.status]
              return (
                <li key={item.id} className="card myitems__row">
                  <Link to={`/items/${item.id}`} className="dealpage__thumb" aria-label="Открыть объявление">
                    {item.coverUrl ? <img src={item.coverUrl} alt="" /> : <span aria-hidden="true">·</span>}
                  </Link>
                  <div className="myitems__body">
                    <div className="myitems__top">
                      <Link to={`/items/${item.id}`} className="myitems__title">{item.title}</Link>
                      <span className={`tag myitems__status myitems__status--${item.status}`}>{statusLabels[item.status]}</span>
                    </div>
                    <p className="muted myitems__meta">
                      {item.category.name} · {conditionLabels[item.condition]} · {formatLabels[item.transferFormat]} · {item.district.name}
                    </p>
                    {note && <p className="muted myitems__meta">{note}</p>}

                    {confirmId === item.id ? (
                      <div className="myitems__actions" role="alertdialog" aria-label="Подтверждение удаления">
                        <span>Удалить объявление?</span>
                        <Button disabled={busy} onClick={() => remove(item)}>Да, удалить</Button>
                        <Button variant="outline" disabled={busy} onClick={() => setConfirmId(null)}>Отмена</Button>
                      </div>
                    ) : (
                      <div className="myitems__actions">
                        {editable && <Link to={`/items/${item.id}/edit`} className="btn btn--outline">Изменить</Link>}
                        {editable && (
                          <Button variant="outline" disabled={busy} onClick={() => toggleHidden(item)}>
                            {item.status === 'published' ? 'Скрыть' : 'Вернуть в каталог'}
                          </Button>
                        )}
                        {item.status !== 'transferred' && (
                          <Button variant="outline" disabled={busy} onClick={() => setConfirmId(item.id)}>Удалить</Button>
                        )}
                      </div>
                    )}
                    {rowError?.id === item.id && <div className="field__err" role="alert">{rowError.message}</div>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {items && items.length < total && (
          <div className="catalog__more">
            <Button variant="outline" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Загружаем…' : 'Показать ещё'}</Button>
          </div>
        )}
      </main>
    </>
  )
}
