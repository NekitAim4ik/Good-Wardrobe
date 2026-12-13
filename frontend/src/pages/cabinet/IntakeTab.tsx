import { useEffect, useState, type FormEvent } from 'react'
import { getCategories } from '../../entities/catalog/api'
import type { Category } from '../../entities/catalog/model'
import { intake } from '../../entities/cabinet/api'
import type { IntakeLineInput, MyPoint, Operation } from '../../entities/cabinet/model'
import { conditionLabels, type ItemCondition } from '../../entities/item/model'
import { Button } from '../../shared/ui/Button'
import { TextField } from '../../shared/ui/TextField'
import { useRequestId } from './useRequestId'

interface LineForm { key: number; categoryId: string; title: string; condition: ItemCondition; quantity: string; weight: string }

let nextKey = 1
const emptyLine = (): LineForm => ({ key: nextKey++, categoryId: '', title: '', condition: 'good', quantity: '1', weight: '' })

// Приём вещей (UC-POINT-01): сотрудник вводит вещи и, если сдающий — участник платформы, его почту
export function IntakeTab({ point, onChanged }: { point: MyPoint; onChanged: () => void }) {
  const requestId = useRequestId()
  const [categories, setCategories] = useState<Category[]>([])
  const [donorEmail, setDonorEmail] = useState('')
  const [comment, setComment] = useState('')
  const [lines, setLines] = useState<LineForm[]>([emptyLine()])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Operation | null>(null)

  useEffect(() => { getCategories().then(setCategories).catch(() => setCategories([])) }, [])

  // Любое изменение формы — новая операция, а не повтор прежней
  const edit = (fn: () => void) => { fn(); requestId.renew(); setError('') }
  const patchLine = (key: number, patch: Partial<LineForm>) =>
    edit(() => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))))

  const total = lines.reduce((s, l) => s + (Number.isInteger(Number(l.quantity)) ? Number(l.quantity) : 0), 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const payload: IntakeLineInput[] = []
    for (const [i, l] of lines.entries()) {
      const qty = Number(l.quantity)
      const weight = l.weight.trim() === '' ? undefined : Number(l.weight.replace(',', '.'))
      if (!l.categoryId) return setError(`Позиция ${i + 1}: выберите категорию.`)
      if (l.title.trim().length < 2) return setError(`Позиция ${i + 1}: опишите вещь.`)
      if (!Number.isInteger(qty) || qty < 1 || qty > 100) return setError(`Позиция ${i + 1}: количество — от 1 до 100.`)
      if (weight !== undefined && (!Number.isFinite(weight) || weight <= 0)) return setError(`Позиция ${i + 1}: вес должен быть больше нуля.`)
      payload.push({ categoryId: Number(l.categoryId), title: l.title.trim(), condition: l.condition, quantity: qty, weightKg: weight })
    }
    setBusy(true)
    setError('')
    try {
      const op = await intake(point.id, {
        requestId: requestId.get(),
        donorEmail: donorEmail.trim() || undefined,
        comment: comment.trim() || undefined,
        lines: payload,
      })
      setResult(op)
      setLines([emptyLine()])
      setDonorEmail('')
      setComment('')
      requestId.renew()
      onChanged()
    } catch (err) {
      // requestId не меняем: повторная отправка не создаст дубль, даже если первый ответ потерялся
      setError(err instanceof Error ? err.message : 'Не удалось сохранить приём.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card pad cabform">
      <h3>Приём вещей</h3>
      {result && (
        <div className="alert" role="status">
          Принято: {result.lines.reduce((s, l) => s + l.quantity, 0)} шт.
          {result.counterpart && result.pointsDelta > 0 && ` Начислено ${result.pointsDelta} балл. — ${result.counterpart.name}.`}
          {result.counterpart && result.pointsDelta === 0 && ' Пункт не участвует в балльной программе: баллы не начислены.'}
          {!result.counterpart && ' Сдающий не указан — баллы не начислялись.'}
        </div>
      )}

      <TextField
        label="Почта сдающего (необязательно)" type="email" value={donorEmail}
        onChange={(e) => edit(() => setDonorEmail(e.target.value))}
        hint={point.pointsEnabled
          ? 'Если сдающий зарегистрирован на платформе, ему начислится 1 балл за каждую вещь.'
          : 'Этот пункт не участвует в балльной программе: баллы не начисляются.'}
      />

      {lines.map((l, i) => (
        <fieldset key={l.key} className="cabline">
          <legend>Позиция {i + 1}</legend>
          <div className="cabline__grid">
            <div className="field">
              <label>Категория</label>
              <select aria-label={`Категория, позиция ${i + 1}`} value={l.categoryId} onChange={(e) => patchLine(l.key, { categoryId: e.target.value })}>
                <option value="">Выберите…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <TextField label="Что именно" value={l.title} maxLength={100} placeholder="Детская куртка, зима" onChange={(e) => patchLine(l.key, { title: e.target.value })} />
            <div className="field">
              <label>Состояние</label>
              <select aria-label={`Состояние, позиция ${i + 1}`} value={l.condition} onChange={(e) => patchLine(l.key, { condition: e.target.value as ItemCondition })}>
                {(Object.keys(conditionLabels) as ItemCondition[]).map((c) => <option key={c} value={c}>{conditionLabels[c]}</option>)}
              </select>
            </div>
            <TextField label="Штук" type="number" min={1} max={100} value={l.quantity} onChange={(e) => patchLine(l.key, { quantity: e.target.value })} />
            <TextField label="Вес, кг (если взвешивали)" inputMode="decimal" value={l.weight} onChange={(e) => patchLine(l.key, { weight: e.target.value })} />
          </div>
          {lines.length > 1 && (
            <Button variant="outline" onClick={() => edit(() => setLines((ls) => ls.filter((x) => x.key !== l.key)))}>Убрать позицию</Button>
          )}
        </fieldset>
      ))}

      <div className="cabform__row">
        <Button variant="outline" icon="plus" onClick={() => edit(() => setLines((ls) => [...ls, emptyLine()]))} disabled={lines.length >= 20}>
          Добавить позицию
        </Button>
        <span className="muted">Всего вещей: {total}</span>
      </div>

      <TextField label="Комментарий (необязательно)" value={comment} maxLength={300} onChange={(e) => edit(() => setComment(e.target.value))} />
      {error && <div className="field__err" role="alert">{error}</div>}
      <Button type="submit" disabled={busy}>{busy ? 'Сохраняем…' : 'Подтвердить приём'}</Button>
    </form>
  )
}
