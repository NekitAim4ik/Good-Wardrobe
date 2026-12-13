import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { getCategories, getDistricts } from '../../entities/catalog/api'
import type { Category, City } from '../../entities/catalog/model'
import { getItem } from '../../entities/item/api'
import type { ItemDetails } from '../../entities/item/model'
import { useAuth } from '../../features/auth/AuthContext'
import { ItemForm } from '../../features/item-form/ItemForm'
import { Header } from '../../widgets/header/Header'
import '../item/item.css'
import '../item-new/new-item.css'

type Data = { item: ItemDetails; categories: Category[]; cities: City[] }

// Редактирование своего объявления. Те же поля и проверки, что при создании.
export function EditItemPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const location = useLocation()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const itemId = Number(id)
    if (!user) return
    if (!Number.isInteger(itemId) || itemId < 1) {
      setError('Объявление не найдено.')
      return
    }
    let alive = true
    Promise.all([getItem(itemId), getCategories(), getDistricts()])
      .then(([item, categories, cities]) => alive && setData({ item, categories, cities }))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Не удалось загрузить объявление.'))
    return () => { alive = false }
  }, [id, user?.id])

  useEffect(() => {
    document.title = 'Изменить объявление — Добрый Шкаф'
    return () => { document.title = 'Добрый Шкаф' }
  }, [])

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  const item = data?.item
  const cannotEdit = item && (!item.viewer.isOwner || item.status === 'transferred' || item.status === 'rejected')

  return (
    <>
      <Header />
      <main className="container newitem">
        <Link to="/my-items" className="itempage__back">← Мои объявления</Link>
        <h1>Изменить объявление</h1>

        {error && <div className="alert alert--bad" role="alert">{error}</div>}
        {!data && !error && <p className="muted" role="status">Загрузка…</p>}
        {cannotEdit && (
          <div className="alert" role="alert">
            {item.viewer.isOwner ? 'Это объявление уже нельзя изменить.' : 'Это не ваше объявление.'}
          </div>
        )}
        {data && !cannotEdit && (
          <div className="card pad">
            {item?.status === 'reserved' && (
              <div className="alert" role="status">
                По вещи идёт сделка: категорию, количество и вес менять нельзя, остальное — можно.
              </div>
            )}
            <ItemForm key={data.item.id} categories={data.categories} cities={data.cities} item={data.item} />
          </div>
        )}
      </main>
    </>
  )
}
