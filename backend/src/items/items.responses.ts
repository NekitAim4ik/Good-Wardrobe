import { DealStatus, ItemCondition, ItemSource, ItemStatus, TransferFormat } from '@prisma/client'
import { Page } from '../common/pagination.dto'

// Ответы API. Это договорённость с фронтендом: те же типы будут в frontend/src/entities.
// Публичные ответы НИКОГДА не содержат email, телефон, точный адрес (BR-LIST-02, NFR-SEC-05).

// Рейтинг пока не считается (методика не утверждена, FR-REV-02): показываем число завершённых сделок
export interface PublicUserDto {
  id: number
  name: string
  completedDeals: number
  memberSince: string // ISO-дата регистрации
}

export interface ItemCardDto {
  id: number
  title: string
  source: ItemSource
  status: ItemStatus
  category: { id: number; name: string }
  condition: ItemCondition
  transferFormat: TransferFormat
  district: { id: number; name: string }
  coverUrl: string | null
  publishedAt: string
}

// Карточка в «Вещах рядом»: то же, что в каталоге, плюс расстояние
export interface NearbyItemCardDto extends ItemCardDto {
  // Км до центра района вещи, округлено до 0,1. Это не адрес автора: точное место договаривается в чате.
  distanceKm: number
}

export interface NearbyPageDto extends Page<NearbyItemCardDto> {
  radiusKm: number
  // От какой точки считали: 'coords' — геолокация, 'district' — выбранный район (тогда он указан в district)
  origin: { kind: 'coords' | 'district'; district: { id: number; name: string } | null }
}

export interface ItemDetailsDto extends ItemCardDto {
  description: string
  wantedInReturn: string | null
  quantity: number
  weightKg: number | null
  meetingNote: string | null
  photos: string[]
  owner: PublicUserDto
  // Что можно делать именно этому зрителю — кнопки на карточке строятся из этого блока
  viewer: {
    isOwner: boolean
    canRequest: boolean // можно написать автору (авторизован, не автор, объявление опубликовано, нет активной сделки)
    activeDealId: number | null // уже начатый диалог по этой вещи
    activeDealStatus: DealStatus | null
  }
}
