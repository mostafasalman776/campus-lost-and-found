/**
 * The web app's services against the in-memory backend (src/lib/api/demo.ts),
 * which stands in for the server. The real server is covered in tests/integration.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { authService } from '@/features/auth/services/authService'
import { chatService } from '@/features/chat/services/chatService'
import { claimsService } from '@/features/claims/claimsService'
import { foundItemsService, PAGE_SIZE } from '@/features/found-items/services/foundItemsService'
import { profileService } from '@/features/settings/services/profileService'
import { setSignedOutHandler } from '@/lib/api/client'
import { demoFetch, demoSession, tables } from '@/lib/api/demo'
import type { FoundItemInput, FoundItemsFilter } from '@/types/models'

const ME = demoSession.userId
const OMAR = '00000000-0000-4000-8000-000000000003'

beforeAll(() => vi.stubGlobal('fetch', demoFetch))
afterAll(() => vi.unstubAllGlobals())
afterEach(() => {
  demoSession.userId = ME
  vi.useRealTimers()
})

const filters: FoundItemsFilter = {
  search: '', category: '', location: '', sort: 'newest', mineOnly: false, kind: 'found', from: '', to: '', page: 1,
}
const input: FoundItemInput = {
  kind: 'found', title: ' Blue bottle ', description: ' A bottle left in room 12. ', additionalDetails: ' dented ',
  category: 'Other', imageUrl: null, locationFound: ' Room 12 ', dateFound: '2026-12-01',
  verificationQuestion: ' What is written on it? ', verificationAnswer: ' Gym ',
}

describe('auth service', () => {
  it('signs in and out and passes the e-mail link calls through', async () => {
    await authService.signOut()
    expect(await authService.getSession()).toBeNull()
    expect(await authService.signIn(' preview@example.com ', 'password1')).toMatchObject({ id: ME })
    expect(await authService.getSession()).toMatchObject({ id: ME })
    expect(await authService.checkResetToken('t')).toBe(true)
    await expect(
      Promise.all([
        authService.signUp(' Name ', ' a@example.com ', 'password1'),
        authService.confirmEmail('t'),
        authService.sendPasswordReset(' a@example.com '),
        authService.resetPassword('t', 'password2'),
        authService.updatePassword('password3'),
      ]),
    ).resolves.toBeDefined()
  })
})

describe('found items service', () => {
  it('filters, sorts and pages the feed', async () => {
    const all = await foundItemsService.list(filters)
    expect(all.total).toBeGreaterThan(1)
    const oldest = await foundItemsService.list({ ...filters, sort: 'oldest' })
    expect(oldest.items[0].id).toBe(all.items.at(-1)!.id)
    expect((await foundItemsService.list({ ...filters, page: 2 })).items).toHaveLength(Math.max(0, all.total - PAGE_SIZE))

    const narrowed = await foundItemsService.list({
      ...filters, search: 'keys', category: 'Keys', location: 'building', from: '2000-01-01', to: '2100-01-01',
    })
    expect(narrowed.items.map((item) => item.title)).toEqual(['Silver keys'])
    expect(await foundItemsService.distinctLocations('lost')).toEqual(['Cafeteria'])
  })

  it('creates, reads, edits and soft deletes a post, trimming what the form sends', async () => {
    const created = await foundItemsService.create(input)
    expect(created).toMatchObject({ title: 'Blue bottle', additionalDetails: 'dented', userId: ME, status: 'Active' })
    expect(tables.item_answers.find((row) => row.item_id === created.id)?.answer).toBe('Gym')

    const updated = await foundItemsService.update(created.id, { ...input, title: 'Green bottle', additionalDetails: ' ', verificationAnswer: 'Pool' })
    expect(updated).toMatchObject({ title: 'Green bottle', additionalDetails: null })
    expect(tables.item_answers.find((row) => row.item_id === created.id)?.answer).toBe('Pool')
    await foundItemsService.update(created.id, { ...input, verificationAnswer: '' })
    expect(tables.item_answers.find((row) => row.item_id === created.id)?.answer).toBe('Pool')

    await expect(foundItemsService.closeLostReport(created.id)).rejects.toMatchObject({ i18nKey: 'claims.errors.not_admin' })
    await foundItemsService.remove(created.id)
    expect((await foundItemsService.getById(created.id))?.status).toBe('Deleted')
    expect(await foundItemsService.getById('missing')).toBeNull()
    expect((await foundItemsService.list({ ...filters, mineOnly: true })).items.map((item) => item.id)).not.toContain(created.id)
  })

  it('lets the owner close a lost report and nobody else', async () => {
    const lost = await foundItemsService.create({ ...input, kind: 'lost', verificationQuestion: '', verificationAnswer: '' })
    demoSession.userId = OMAR
    await expect(foundItemsService.closeLostReport(lost.id)).rejects.toBeTruthy()
    demoSession.userId = ME
    expect((await foundItemsService.closeLostReport(lost.id)).status).toBe('Returned')
  })

  it('refuses a found item without a question, and unknown categories', async () => {
    await expect(foundItemsService.create({ ...input, verificationQuestion: '' })).rejects.toMatchObject({ i18nKey: 'claims.errors.question_required' })
    expect(foundItemsService.assertCategory('Keys')).toBe('Keys')
    expect(() => foundItemsService.assertCategory('Boats')).toThrow()
  })

  it('does not call the server for empty id lists', async () => {
    expect(await foundItemsService.getByIds([])).toEqual([])
    expect(await foundItemsService.getPublicProfiles([])).toEqual([])
    await expect(demoFetch('/api/profiles')).resolves.toMatchObject({ status: 200 })
  })
})

describe('claims service', () => {
  it('lists open claims for the admin with the right answer, then approves and returns', async () => {
    const open = await claimsService.listOpen()
    expect(open.map((claim) => claim.correctAnswer)).toEqual(['7', '7'])
    expect(open[0].claimantName).not.toBe('')

    await expect(claimsService.markReturned('item-3')).rejects.toMatchObject({ i18nKey: 'claims.errors.no_approved_claim' })
    await claimsService.review(open[0].id, true)
    await expect(claimsService.review(open[1].id, true)).rejects.toMatchObject({ i18nKey: 'claims.errors.claim_taken' })
    await claimsService.review(open[1].id, false)
    await expect(claimsService.review('missing', true)).rejects.toMatchObject({ i18nKey: 'claims.errors.not_pending' })
    await claimsService.markReturned('item-3')
    await expect(claimsService.markReturned('missing')).rejects.toMatchObject({ i18nKey: 'claims.errors.claim_unavailable' })
    // The returned item is no longer waiting, so its claim leaves the list.
    expect(await claimsService.listOpen()).toEqual([])
  })

  it('submits a claim once and shows the student their own claims', async () => {
    demoSession.userId = OMAR
    await claimsService.submit('item-1', 'A panda')
    expect(await claimsService.mine()).toMatchObject({ 'item-1': 'Pending' })
    await expect(claimsService.submit('item-1', 'again')).rejects.toMatchObject({ i18nKey: 'claims.errors.claim_duplicate' })
    await expect(claimsService.submit('missing', 'x')).rejects.toMatchObject({ i18nKey: 'claims.errors.claim_unavailable' })
  })

  it('returns nothing when there are no claims', async () => {
    demoSession.userId = 'nobody'
    expect(await claimsService.listOpen()).toEqual([])
  })
})

describe('chat service', () => {
  it('opens one conversation per item, sends, and marks messages read', async () => {
    expect(await chatService.openConversation('item-1')).toBe('conv-1')
    const id = await chatService.openConversation('item-2')
    expect(await chatService.openConversation('item-2')).toBe(id)
    expect((await chatService.listSummaries()).find((c) => c.id === id)?.lastMessage).toBeNull()

    expect(await chatService.getUnreadCount()).toBe(1)
    await chatService.markRead('conv-1')
    expect(await chatService.getUnreadCount()).toBe(0)

    expect((await chatService.sendMessage(id, '  hello  ')).content).toBe('hello')
    expect(await chatService.listMessages(id)).toHaveLength(1)
    expect((await chatService.listSummaries()).find((c) => c.id === id)).toMatchObject({ lastMessage: { content: 'hello' }, unreadCount: 0 })
  })

  it('polls while the tab is visible and stops when unsubscribed', async () => {
    const page = { hidden: false }
    vi.stubGlobal('document', page)
    vi.useFakeTimers()
    const onMessages = vi.fn()
    const onChange = vi.fn()
    const stopMessages = chatService.subscribeToMessages('conv-1', onMessages)
    const stopActivity = chatService.subscribeToActivity(onChange)

    await vi.advanceTimersByTimeAsync(5000)
    expect(onMessages).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)

    page.hidden = true
    await vi.advanceTimersByTimeAsync(10_000)
    expect(onChange).toHaveBeenCalledTimes(1)

    page.hidden = false
    stopMessages()
    stopActivity()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(onMessages).toHaveBeenCalledTimes(1)
  })
})

describe('profile service', () => {
  it('reads and updates the profile', async () => {
    expect((await profileService.getProfile())?.id).toBe(ME)
    expect((await profileService.updateLanguage('ar')).preferredLanguage).toBe('ar')
    expect(await profileService.updateNotificationPreferences(false, true)).toMatchObject({ notifyMessages: false, notifyGeneral: true })
    await profileService.removeAvatar('https://elsewhere.example/a.png')
    await profileService.removeAvatar('/uploads/avatars/x/y.png')
    expect(await profileService.deleteAccount()).toBe(true)
    demoSession.userId = 'nobody'
    expect(await profileService.getProfile()).toBeNull()
  })

  it('accepts only the two languages', () => {
    expect(profileService.assertValidLanguage('en')).toBe('en')
    expect(profileService.assertValidLanguage('ar')).toBe('ar')
    expect(() => profileService.assertValidLanguage('fr')).toThrow()
  })
})

describe('server errors', () => {
  it('turns them into translation keys and reports a lost session', async () => {
    const signedOut = vi.fn()
    setSignedOutHandler(signedOut)

    vi.stubGlobal('fetch', async () => new Response('{"message":"authentication required"}', { status: 401 }))
    await expect(chatService.getUnreadCount()).rejects.toMatchObject({ i18nKey: 'errors.forbidden' })
    expect(signedOut).toHaveBeenCalledTimes(1)

    vi.stubGlobal('fetch', async () => new Response('not json', { status: 429, statusText: 'Too Many Requests' }))
    await expect(chatService.getUnreadCount()).rejects.toMatchObject({ i18nKey: 'errors.rateLimited' })

    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(chatService.getUnreadCount()).rejects.toMatchObject({ i18nKey: 'errors.network' })
    // A failed poll is ignored; the next one tries again.
    vi.stubGlobal('document', { hidden: false })
    vi.useFakeTimers()
    const onMessages = vi.fn()
    const stop = chatService.subscribeToMessages('conv-1', onMessages)
    await vi.advanceTimersByTimeAsync(3000)
    stop()
    expect(onMessages).not.toHaveBeenCalled()
    vi.stubGlobal('fetch', demoFetch)
  })

  it('answers unknown demo routes with 404 and surfaces demo bugs', async () => {
    expect((await demoFetch('/api/nothing')).status).toBe(404)
    await expect(demoFetch('/api/conversations', { method: 'POST', body: '{"itemId":"missing"}' })).rejects.toThrow()
  })
})
