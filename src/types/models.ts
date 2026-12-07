export type Language = 'en' | 'ar'
export type ItemCategory =
  | 'Electronics'
  | 'Wallets & Money'
  | 'Keys'
  | 'Bags & Backpacks'
  | 'Books & Notebooks'
  | 'Clothing'
  | 'Accessories'
  | 'Other'
import type { ItemKind } from '@/features/claims/rules'
export type { ClaimStatus, ItemKind } from '@/features/claims/rules'

export type ItemStatus = 'Active' | 'Returned' | 'Deleted'

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Wallets & Money',
  'Keys',
  'Bags & Backpacks',
  'Books & Notebooks',
  'Clothing',
  'Accessories',
  'Other',
]

export type Profile = {
  id: string
  fullName: string
  universityEmail: string | null
  avatarUrl: string | null
  preferredLanguage: Language
  notifyMessages: boolean
  notifyGeneral: boolean
  isAdmin: boolean
  createdAt: string
}

export type PublicProfile = {
  id: string
  fullName: string
  avatarUrl: string | null
}

export type FoundItem = {
  id: string
  userId: string
  title: string
  description: string
  additionalDetails: string | null
  category: ItemCategory
  imageUrl: string | null
  locationFound: string
  dateFound: string
  kind: ItemKind
  verificationQuestion: string | null
  status: ItemStatus
  createdAt: string
  updatedAt: string
}

export type FoundItemInput = {
  title: string
  description: string
  additionalDetails?: string | null
  category: ItemCategory
  imageUrl: string | null
  locationFound: string
  dateFound: string
  kind: ItemKind
  verificationQuestion?: string
  /** Left empty on edit to keep the saved answer. */
  verificationAnswer?: string
}

export type FoundItemUpdate = Partial<Omit<FoundItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>

export type Conversation = {
  id: string
  foundItemId: string
  studentId: string
  finderId: string
  createdAt: string
}

export type Message = {
  id: string
  conversationId: string
  senderId: string
  content: string
  createdAt: string
  isRead: boolean
}

/** Conversation plus everything the Chat UI needs for a single list row. */
export type ConversationSummary = {
  conversation: Conversation
  item: FoundItem | null
  otherProfile: PublicProfile | null
  lastMessage: Message | null
  unreadCount: number
}

export type Pagination = {
  page: number
  pageSize: number
  total: number
}

export type FoundItemsFilter = {
  search: string
  category: ItemCategory | ''
  location: string
  sort: 'newest' | 'oldest'
  mineOnly: boolean
  kind: ItemKind
  /** Inclusive yyyy-mm-dd bounds on the found / lost date; empty means open. */
  from: string
  to: string
  page: number
}
