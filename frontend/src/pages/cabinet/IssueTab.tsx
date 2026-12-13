import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getInventory, issue } from '../../entities/cabinet/api'
import type { InventoryItem, MyPoint, Operation } from '../../entities/cabinet/model'
import { conditionLabels } from '../../entities/item/model'
import { Button } from '../../shared/ui/Button'
import { TextField } from '../../shared/ui/TextField'
import { useRequestId } from './useRequestId'

// Выдача вещей (FR-ORG-04, FR-PTS-04): выбираем со склада вещи и количество; если выдача за баллы —
// нужна почта получателя, баллы списываются атомарно и не уходят в минус
export function IssueTab({ point, version, onChanged }: { point: MyPoint; version: number; onChanged: () => void }) {
  const requestId = useRequestId()
  const [items, setItems] = useState<InventoryItem[] | null>(null)
  const [qty, setQty] = useState<Record<number, string>>({})
  const [recipientEmail, setRecipientEmail] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Operation | null>(null)

  const load = useCallback(() => {
    getInventory(point.id, 1, 50)
      .then((p) => setItems(p.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить склад.'))
  }, [point.id])
  useEffect(load, [load, version])

  const edit = (fn: () => void) => { fn(); requestId.renew(); setError('') }

  const chosen = Object.entries(qty)
    .map(([id, v]) => ({ inventoryItemId: Number(id), quantity: Number(v) }))
    .filter((l) => Number.isInteger(l.quantity) && l.quantity > 0)
  const totalItems = chosen.reduce((s, l) => s + l.quantity, 0)
  const cost = point.pointsEnabled ? totalItems * point.issueCostPoints : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (chosen.length === 0) return setError('Выберите хотя бы одну вещь и укажите количество.')
    if (cost > 0 && !recipientEmail.trim()) return setError(`Выдача идёт за баллы (${cost}): укажите почту получателя.`)
    setBusy(true)
    setError('')
    try {
      const op = await issue(point.id, {
        requestId: requestId.get(), recipientEmail: recipientEmail.trim() || undefined,
        comment: comment.trim() || undefined, lines: chosen,
      })
      setResult(op)
      setQty({})
      setRecipientEmail('')
      setComment('')
      requestId.renew()
      onChanged()
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось оформить выдачу.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card pad cabform">
      <h3>Выдача вещей</h3>
      {point.pointsEnabled
        ? <p className="muted">Выдача за баллы: {point.issueCostPoints} за вещь. Баллы списываются у получателя.</p>
        : <p className="muted">Пункт не участвует в балльной программе: выдача без списания баллов.</p>}
      {result && (
        <div className="alert" role="status">
          Выдано: {result.lines.reduce((s, l) => s + l.quantity, 0)} шт.
          {result.pointsDelta < 0 && ` Списано ${-result.pointsDelta} балл. у ${result.counterpart?.name}.`}
        </div>
      )}

      {!items && !error && <p className="muted" role="status">Загрузка склада…</p>}
      {items && items.length === 0 && <p className="muted">На складе пусто: сначала примите вещи.</p>}
      {items && items.length > 0 && (
        <table className="ctable">
          <thead><tr><th>Вещь</th><th>Категория</th><th>Состояние</th><th>Есть</th><th>Выдать</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.title}</td>
                <td>{i.category.name}</td>
                <td>{conditionLabels[i.condition]}</td>
                <td>{i.quantity}</td>
                <td>
                  <input
                    type="number" min={0} max={i.quantity} className="ctable__qty" aria-label={`Выдать: ${i.title}`}
                    value={qty[i.id] ?? ''} onChange={(e) => edit(() => setQty((q) => ({ ...q, [i.id]: e.target.value })))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <TextField
        label={cost > 0 ? 'Почта получателя' : 'Почта получателя (необязательно)'} type="email" value={recipientEmail}
        onChange={(e) => edit(() => setRecipientEmail(e.target.value))}
        hint={totalItems > 0 && cost > 0 ? `Будет списано ${cost} балл.` : undefined}
      />
      <TextField label="Комментарий (необязательно)" value={comment} maxLength={300} onChange={(e) => edit(() => setComment(e.target.value))} />
      {error && <div className="field__err" role="alert">{error}</div>}
      <Button type="submit" disabled={busy || !items || items.length === 0}>{busy ? 'Оформляем…' : 'Подтвердить выдачу'}</Button>
    </form>
  )
}
