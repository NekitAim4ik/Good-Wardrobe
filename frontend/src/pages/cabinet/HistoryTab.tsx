import { useCallback, useEffect, useState } from 'react'
import { getOperations } from '../../entities/cabinet/api'
import { opTypeLabels, type OpType, type Operation } from '../../entities/cabinet/model'
import { formatDateTime } from '../../shared/lib/date'
import { Button } from '../../shared/ui/Button'

// Журнал операций пункта: кто, когда и что принял/выдал/списал (FR-ORG-09)
export function HistoryTab({ pointId, version }: { pointId: number; version: number }) {
  const [type, setType] = useState<'' | OpType>('')
  const [items, setItems] = useState<Operation[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)

  const load = useCallback(() => {
    setError('')
    setItems(null)
    getOperations(pointId, 1, type || undefined)
      .then((p) => { setItems(p.items); setTotal(p.total); setPage(1) })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить историю.'))
  }, [pointId, type])
  useEffect(load, [load, version])

  async function more() {
    setLoadingMore(true)
    try {
      const p = await getOperations(pointId, page + 1, type || undefined)
      setItems((prev) => [...(prev ?? []), ...p.items.filter((n) => !(prev ?? []).some((x) => x.id === n.id))])
      setPage(p.page)
      setTotal(p.total)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить ещё.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="card pad">
      <div className="cabform__row">
        <h3>История операций</h3>
        <select aria-label="Тип операции" value={type} onChange={(e) => setType(e.target.value as '' | OpType)}>
          <option value="">Все</option>
          {(Object.keys(opTypeLabels) as OpType[]).map((t) => <option key={t} value={t}>{opTypeLabels[t]}</option>)}
        </select>
      </div>
      {error && <div className="field__err" role="alert">{error}</div>}
      {!items && !error && <p className="muted" role="status">Загрузка…</p>}
      {items && items.length === 0 && <p className="muted">Операций пока нет.</p>}
      {items && items.length > 0 && (
        <ul className="oplist">
          {items.map((op) => (
            <li key={op.id}>
              <div className="oplist__head">
                <span className={`tag optag--${op.type}`}>{opTypeLabels[op.type]}</span>
                <span className="muted">{formatDateTime(op.createdAt)} · {op.performedBy.name}</span>
              </div>
              <div>{op.lines.map((l) => `${l.title} × ${l.quantity}`).join(', ')}</div>
              <div className="muted">
                {op.counterpart && `${op.type === 'intake' ? 'Сдал' : 'Получил'}: ${op.counterpart.name}. `}
                {op.pointsDelta !== 0 && `Баллы: ${op.pointsDelta > 0 ? '+' : ''}${op.pointsDelta}. `}
                {op.comment}
              </div>
            </li>
          ))}
        </ul>
      )}
      {items && items.length < total && (
        <div className="catalog__more"><Button variant="outline" onClick={more} disabled={loadingMore}>{loadingMore ? 'Загружаем…' : 'Показать ещё'}</Button></div>
      )}
    </div>
  )
}
