import type { ConversationRow, FoundItemRow, MessageRow, ProfileRow, PublicProfileRow } from './types'
import type { Conversation, FoundItem, ItemCategory, Language, Message, Profile, PublicProfile } from '@/types/models'

export function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    universityEmail: row.university_email,
    avatarUrl: row.avatar_url,
    preferredLanguage: row.preferred_language as Language,
    notifyMessages: row.notify_messages,
    notifyGeneral: row.notify_general,
    isAdmin: Boolean(row.is_admin),
    createdAt: row.created_at,
  }
}

export function mapPublicProfile(row: PublicProfileRow): PublicProfile {
  return { id: row.id, fullName: row.full_name, avatarUrl: row.avatar_url }
}

export function mapFoundItem(row: FoundItemRow): FoundItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    additionalDetails: row.additional_details,
    category: row.category as ItemCategory,
    imageUrl: row.image_url,
    locationFound: row.location_found,
    dateFound: row.date_found,
    kind: row.kind ?? 'found',
    verificationQuestion: row.verification_question ?? null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    content: row.content,
    createdAt: row.created_at,
    isRead: row.is_read,
  }
}

export function mapConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    foundItemId: row.found_item_id,
    studentId: row.student_id,
    finderId: row.finder_id,
    createdAt: row.created_at,
  }
}
