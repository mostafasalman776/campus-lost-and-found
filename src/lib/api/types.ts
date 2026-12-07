/** Rows as the API returns them. They mirror the tables in supabase/migrations. */

export type ProfileRow = {
  id: string
  full_name: string
  university_email: string | null
  avatar_url: string | null
  preferred_language: 'en' | 'ar'
  notify_messages: boolean
  notify_general: boolean
  /** Set in the database only. */
  is_admin: boolean
  created_at: string
}

export type ProfileUpdate = Partial<
  Pick<ProfileRow, 'full_name' | 'avatar_url' | 'preferred_language' | 'notify_messages' | 'notify_general'>
>

export type FoundItemRow = {
  id: string
  user_id: string
  title: string
  description: string
  additional_details: string | null
  category: string
  image_url: string | null
  location_found: string
  date_found: string
  kind: 'found' | 'lost'
  verification_question: string | null
  status: 'Active' | 'Returned' | 'Deleted'
  created_at: string
  updated_at: string
}

export type FoundItemInsert = {
  title: string
  description: string
  additional_details?: string | null
  category: string
  image_url: string | null
  location_found: string
  date_found: string
  kind?: 'found' | 'lost'
  verification_question?: string | null
  /** Write only: the database moves it to item_answers. */
  verification_answer?: string
}

export type ClaimRow = {
  id: string
  item_id: string
  claimant_id: string
  answer: string
  status: 'Pending' | 'Approved' | 'Rejected'
  created_at: string
}

export type ItemAnswerRow = { item_id: string; answer: string }

export type ConversationRow = {
  id: string
  found_item_id: string
  student_id: string
  finder_id: string
  created_at: string
}

export type MessageRow = {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  created_at: string
  is_read: boolean
}

export type PublicProfileRow = Pick<ProfileRow, 'id' | 'full_name' | 'avatar_url'>

export type ConversationSummaryRow = {
  id: string
  found_item_id: string
  student_id: string
  finder_id: string
  created_at: string
  last_message_content: string | null
  last_message_created_at: string | null
  last_message_sender_id: string | null
  unread_count: number
}
