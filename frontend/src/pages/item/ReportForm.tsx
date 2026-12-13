import { useId, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { reportItem } from '../../entities/item/api'
import { reportReasonLabels, type ReportReason } from '../../entities/item/model'
import { useAuth } from '../../features/auth/AuthContext'
import { Button } from '../../shared/ui/Button'

// «Пожаловаться на объявление» (FR-LIST-07): причина из списка, при «Другое» нужен комментарий.
export function ReportForm({ itemId }: { itemId: number }) {
  const { user } = useAuth()
  const location = useLocation()
  const reasonId = useId()
  const commentId = useId()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason>('prohibited_item')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  if (sent) return <p className="contact__note" role="status">Спасибо! Жалоба отправлена, модератор её проверит.</p>

  if (!user) {
    return (
      <p className="contact__note">
        <Link to="/login" state={{ from: location.pathname }}>Войдите</Link>, чтобы пожаловаться на объявление
      </p>
    )
  }

  if (!open) {
    return <button type="button" className="linkbtn" onClick={() => setOpen(true)}>Пожаловаться на объявление</button>
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (reason === 'other' && !comment.trim()) {
      setError('Опишите, что не так.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await reportItem(itemId, { reason, comment: comment.trim() || undefined })
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить жалобу.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="reportform">
      <div className="field">
        <label htmlFor={reasonId}>Что не так с объявлением?</label>
        <select id={reasonId} value={reason} onChange={(e) => { setReason(e.target.value as ReportReason); setError('') }}>
          {(Object.keys(reportReasonLabels) as ReportReason[]).map((r) => <option key={r} value={r}>{reportReasonLabels[r]}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={commentId}>Комментарий{reason === 'other' ? '' : ' (необязательно)'}</label>
        <textarea id={commentId} maxLength={1000} value={comment} onChange={(e) => { setComment(e.target.value); setError('') }} />
      </div>
      {error && <div className="field__err" role="alert">{error}</div>}
      <div className="msgform__actions">
        <Button type="submit" disabled={busy}>{busy ? 'Отправляем…' : 'Отправить жалобу'}</Button>
        <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Отмена</Button>
      </div>
    </form>
  )
}
