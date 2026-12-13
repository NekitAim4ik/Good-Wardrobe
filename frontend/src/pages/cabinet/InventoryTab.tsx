import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getInventory, writeoff } from '../../entities/cabinet/api'
import type { InventoryItem, MyPoint } from '../../entities/cabinet/model'
import { conditionLabels } from '../../entities/item/model'
import { formatDateTime } from '../../shared/lib/date'
import { Button } from '../../shared/ui/Button'
import { useRequestId } from './useRequestId'

// Склад пункта: что принято и сколько осталось. Списание (брак, порча) — только организатор, с причиной.
export function InventoryTab({ point, version, isOrganizer, onChanged }: { point: MyPoint; version: number; isOrganizer: boolean; onChanged: () => void }) {
  const requestId = useRequestId()
  const [items, setItems] = useState<InventoryItem[] | null>(null)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState<number | null>(null)
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    setError('')
    getInventory(point.id, 1, 50)
      .then((p) => setItems(p.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить склад.'))
  }, [point.id])
  useEffect(load, [load, version])

  async function submit(e: FormEvent, item: InventoryItem) {
    e.preventDefault()
    const n = Number(qty)
    if (!Number.isInteger(n) || n < 1 || n > item.quantity) return setError(`Количество — от 1 до ${item.quantity}.`)
    if (reason.trim().length < 3) return setError('Укажите причину списания.')
    setBusy(true)
    setError('')
    try {
      await writeoff(point.id, { requestId: requestId.get(), reason: reason.trim(), lines: [{ inventoryItemId: item.id, quantity: n }] })
      requestId.renew()
      setOpenId(null)
      setReason('')
      onChanged()
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось списать.')
    } finally {
      setBusy(false)
    }
  }

  const total = items?.reduce((s, i) => s + i.quantity, 0) ?? 0
  return (
    <div className="card pad">
      <h3>Склад{items && <span className="muted"> · всего {total} шт.</span>}</h3>
      {error && <div className="field__err" role="alert">{error}</div>}
      {!items && !error && <p className="muted" role="status">Загрузка…</p>}
      {items && items.length === 0 && <p className="muted">Пока ничего нет. Вещи появятся после приёма.</p>}
      {items && items.length > 0 && (
        <table className="ctable">
          <thead><tr><th>Вещь</th><th>Категория</th><th>Состояние</th><th>Осталось</th><th>Принято</th>{isOrganizer && <th />}</tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.title}{i.weightKg !== null && <span className="muted"> · {i.weightKg} кг</span>}</td>
                <td>{i.category.name}</td>
                <td>{conditionLabels[i.condition]}</td>
                <td>{i.quantity} из {i.initialQuantity}</td>
                <td>{formatDateTime(i.receivedAt)}</td>
                {isOrganizer && (
                  <td>
                    {openId === i.id ? (
                      <form onSubmit={(e) => submit(e, i)} className="ctable__inline">
                        <input type="number" min={1} max={i.quantity} value={qty} aria-label="Сколько списать" className="ctable__qty" onChange={(e) => { setQty(e.target.value); requestId.renew() }} />
                        <input value={reason} placeholder="Причина" maxLength={300} aria-label="Причина списания" onChange={(e) => { setReason(e.target.value); requestId.renew() }} />
                        <Button type="submit" disabled={busy}>Списать</Button>
                        <Button variant="outline" onClick={() => setOpenId(null)}>Отмена</Button>
                      </form>
                    ) : (
                      <Button variant="outline" onClick={() => { setOpenId(i.id); setQty('1'); setReason(''); setError('') }}>Списать</Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
