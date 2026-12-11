import { DealStatus, ItemCondition, ItemSource, ItemStatus, TransferFormat } from '@prisma/client'
import { Page } from '../common/pagination.dto'


export interface PublicUserDto {
  id: number
  name: string
  completedDeals: number
  memberSince: string 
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

export interface NearbyItemCardDto extends ItemCardDto {
  distanceKm: number
}

export interface NearbyPageDto extends Page<NearbyItemCardDto> {
  radiusKm: number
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
  viewer: {
    isOwner: boolean
    canRequest: boolean 
    activeDealId: number | null 
    activeDealStatus: DealStatus | null
  }
}