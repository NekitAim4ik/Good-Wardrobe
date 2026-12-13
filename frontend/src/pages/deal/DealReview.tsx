import { useId, useState, type FormEvent } from 'react'
import { createReview } from '../../entities/deal/api'
import type { DealDetails, Review } from '../../entities/deal/model'
import { Button } from '../../shared/ui/Button'

const REVIEW_MAX = 1000
const RATING_HINTS = ['Ужасно', 'Плохо', 'Нормально', 'Хорошо', 'Отлично']

const Stars = ({ value }: { value: number }) => (
  <span aria-label={`Оценка ${value} из 5`}>{'★'.repeat(value)}{'☆'.repeat(5 - value)}</span>
)

function ReviewView({ title, review }: { title: string; review: Review }) {
  return (
    <div className="review">
      <strong>{title}</strong>
      <p className="review__stars"><Stars value={review.rating} /></p>
      {review.text && <p className="review__text">{review.text}</p>}
    </div>
  )
}

// Отзыв о собеседнике после завершённой сделки (FR-REV-01): одна оценка 1–5 и необязательный текст.
// Показывать ли форму, решает сервер: deal.actions содержит 'review', пока отзыв не оставлен.
export function DealReview({ deal, onChanged }: { deal: DealDetails; onChanged: (d: DealDetails) => void }) {
  const textId = useId()
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (deal.status !== 'completed') return null
  const canReview = deal.actions.includes('review')
  if (!canReview && !deal.myReview && !deal.counterpartReview) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (rating < 1) {
      setError('Поставьте оценку от 1 до 5.')
      return
    }
    setBusy(true)
    setError('')
    try {
      onChanged(await createReview(deal.id, { rating, text: text.trim() || undefined }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить отзыв.')
      setBusy(false)
    }
  }

  const who = deal.counterpart.name
  return (
    <div className="card pad">
      <h3>Отзыв</h3>
      {canReview ? (
        <form onSubmit={submit} noValidate className="actions">
          <p className="actions__note">Как всё прошло с {who}? Ваш отзыв увидят другие участники.</p>
          <div role="radiogroup" aria-label="Оценка" className="stars">
            {RATING_HINTS.map((hint, i) => (
              <button
                key={hint}
                type="button"
                role="radio"
                aria-checked={rating === i + 1}
                aria-label={`${i + 1} — ${hint}`}
                className={`stars__btn${i < rating ? ' is-on' : ''}`}
                onClick={() => { setRating(i + 1); setError('') }}
              >★</button>
            ))}
          </div>
          {rating > 0 && <p className="muted actions__note">{RATING_HINTS[rating - 1]}</p>}
          <div className="field">
            <label htmlFor={textId}>Комментарий (необязательно)</label>
            <textarea id={textId} maxLength={REVIEW_MAX} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {error && <div className="field__err" role="alert">{error}</div>}
          <Button type="submit" disabled={busy}>{busy ? 'Сохраняем…' : 'Оставить отзыв'}</Button>
        </form>
      ) : (
        deal.myReview && <ReviewView title="Ваш отзыв" review={deal.myReview} />
      )}
      {deal.counterpartReview && <ReviewView title={`Отзыв от ${who}`} review={deal.counterpartReview} />}
    </div>
  )
}
