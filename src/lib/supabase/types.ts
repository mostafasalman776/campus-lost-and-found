/** Database types mirror supabase/migrations. Regenerate with Supabase CLI if the schema changes. */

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

export type ProfileInsert = {
  id: string
  full_name?: string
  university_email?: string | null
  avatar_url?: string | null
  preferred_language?: 'en' | 'ar'
  notify_messages?: boolean
  notify_general?: boolean
}

export type ProfileUpdate = Partial<Omit<ProfileRow, 'id' | 'created_at' | 'is_admin'>>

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
  user_id: string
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
  status?: 'Active' | 'Returned'
}

export type FoundItemUpdate = Partial<Omit<FoundItemRow, 'id' | 'user_id' | 'created_at' | 'updated_at'>> & {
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

export type MessageInsert = {
  conversation_id: string
  sender_id: string
  content: string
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

export type Database = {
  public: {
    Tables: {
      profiles: { Row: ProfileRow; Insert: ProfileInsert; Update: ProfileUpdate; Relationships: [] }
      found_items: { Row: FoundItemRow; Insert: FoundItemInsert; Update: FoundItemUpdate; Relationships: [] }
      conversations: { Row: ConversationRow; Insert: ConversationRow; Update: ConversationRow; Relationships: [] }
      messages: { Row: MessageRow; Insert: MessageInsert; Update: Partial<MessageRow>; Relationships: [] }
      claims: { Row: ClaimRow; Insert: never; Update: never; Relationships: [] }
      item_answers: { Row: ItemAnswerRow; Insert: never; Update: never; Relationships: [] }
    }
    Views: Record<string, never>
    Functions: {
      get_public_profiles: { Args: { p_ids: string[] }; Returns: PublicProfileRow[] }
      open_conversation: { Args: { p_found_item_id: string }; Returns: string }
      mark_conversation_read: { Args: { p_conversation_id: string }; Returns: number }
      get_unread_message_count: { Args: Record<string, never>; Returns: number }
      get_conversation_summaries: { Args: Record<string, never>; Returns: ConversationSummaryRow[] }
      submit_claim: { Args: { p_item_id: string; p_answer: string }; Returns: string }
      review_claim: { Args: { p_claim_id: string; p_approve: boolean }; Returns: void }
      mark_item_returned: { Args: { p_item_id: string }; Returns: void }
      delete_my_account: { Args: Record<string, never>; Returns: void }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
