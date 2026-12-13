import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { ItemDetails } from '../../entities/item/model'
import { useAuth } from '../../features/auth/AuthContext'
import { Button } from '../../shared/ui/Button'
import { MessageForm } from './MessageForm'

// Блок действий на карточке. Какое из пяти состояний показать, решает ответ сервера (viewer),
// а не фронтенд: правила «кто может написать автору» лежат на backend.
export function ContactPanel({ item }: { item: ItemDetails }) {
  const { user } = useAuth()
  const location = useLocation()
  const [writing, setWriting] = useState(false)
  const { viewer } = item

  // 1. Автор
  if (viewer.isOwner) {
    const editable = item.status === 'published' || item.status === 'hidden'
    return (
      <>
        <p className="contact__note">Это ваше объявление.</p>
        {editable && <Link to={`/items/${item.id}/edit`} className="btn btn--outline contact__btn">Изменить</Link>}
        <Link to="/my-items" className="contact__note">Все мои объявления</Link>
      </>
    )
  }

  // 2. Диалог по этой вещи уже начат
  if (viewer.activeDealId !== null) {
    return (
      <Link to={`/deals/${viewer.activeDealId}`} className="btn btn--primary contact__btn">
        Открыть диалог
      </Link>
    )
  }

  // 3. Вещь недоступна: кнопки нет, причина показана в плашке над карточкой
  if (item.status !== 'published') {
    return <p className="contact__note">Написать автору сейчас нельзя.</p>
  }

  // 4. Гость: вход, после которого вернём на эту карточку (AuthPage читает state.from)
  if (!user) {
    const state = { from: location.pathname }
    return (
      <>
        <Link to="/login" state={state} className="btn btn--primary contact__btn">
          Войдите, чтобы написать
        </Link>
        <p className="contact__note">
          Нет аккаунта? <Link to="/register" state={state}>Зарегистрируйтесь</Link>
        </p>
      </>
    )
  }

  // 5. Можно написать автору: кнопка открывает форму первого сообщения
  if (!viewer.canRequest) return <p className="contact__note">Написать автору сейчас нельзя.</p>
  if (writing) return <MessageForm itemId={item.id} onCancel={() => setWriting(false)} />
  return (
    <>
      <Button className="contact__btn" onClick={() => setWriting(true)}>Написать автору</Button>
      <p className="contact__note">Автор увидит ваше сообщение и ответит в чате.</p>
    </>
  )
}
