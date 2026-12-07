import assert from 'node:assert/strict'
import { DataTable, Given, Then, When } from '@cucumber/cucumber'
import { tables } from '../../src/lib/api/demo.ts'
import {
  addUser, approve, as, claim, en, feed, itemByTitle, markReturned, myClaim, post,
  postWithApprovedClaim, request, signIn, state,
} from './support.ts'
import type { ClaimRow } from '../../src/lib/api/types.ts'

const errorMessage = () => en.claims.errors[state.error as keyof typeof en.claims.errors]
const currentItem = () => tables.found_items.find((i) => i.id === state.itemId)!

// Setup

Given('the lost and found system is running', () => {})

Given('the following users exist:', (users: DataTable) => {
  for (const { name, role } of users.hashes()) addUser(name, role === 'admin')
})

Given(/^(\w+) is signed in as an? (?:student|admin)$/, (name: string) => signIn(name))
Given('I am logged in as a student who did not post the item', () => signIn('Student'))
Given('I am logged in as another student', () => signIn('Another student'))
Given('I am logged in as a Student Affairs admin', () => signIn('Admin'))

Given('a found item {string} is posted with a verification question', async (title: string) => {
  await as('Finder', () => post({ title }))
})

Given(
  'a found item {string} with the verification question {string} and the answer {string}',
  async (title: string, question: string, answer: string) => {
    await as('Finder', () => post({ title, verification_question: question, verification_answer: answer }))
  },
)

Given(/^a found item "([^"]*)" (?:already )?has an approved claim$/, async (title: string) => {
  await postWithApprovedClaim(title, 'Owner')
})

Given('{word} has a pending claim on the item {string}', async (name: string, title: string) => {
  await as('Finder', () => post({ title }))
  await as(name, () => claim(state.itemId, 'Panda'))
})

Given('the item {string} is marked as {string}', async (title: string, status: string) => {
  await postWithApprovedClaim(title, 'Owner')
  await as('Admin', () => markReturned(state.itemId))
  assert.equal(currentItem().status, status)
})

// Posting a found item

When('she opens the {string} page', (_page: string) => {
  state.draft = {}
})
When('she enters the item name {string}', (title: string) => {
  state.draft.title = title
})
When('she enters the location {string}', (location: string) => {
  state.draft.location_found = location
})
When('she enters the verification question {string}', (question: string) => {
  state.draft.verification_question = question
})
When('she enters the secret answer {string}', (answer: string) => {
  state.draft.verification_answer = answer
  state.answer = answer
})
When('she submits the form', async () => {
  await post(state.draft)
  assert.equal(state.error, '')
})

Then('the item {string} appears in the list of found items', async (title: string) => {
  state.results = await feed()
  assert.ok(state.results.some((i) => i.title === title))
})
Then('the item shows the verification question', () => {
  assert.equal(state.results[0].verification_question, state.draft.verification_question)
})
Then('the item does not show the secret answer', async () => {
  assert.ok(!JSON.stringify(state.results).includes(state.answer))
  const data = await as('Another student', () => request('GET', `/api/item-answers?ids=${state.itemId}`))
  assert.deepEqual(data, [])
})

// Claiming

When('he opens the item {string}', async (title: string) => {
  const found = (await feed()).find((i) => i.title === title)
  assert.ok(found)
  state.itemId = found.id
})
When('he clicks {string}', async (_button: string) => {
  // The button is offered only to a student without a claim on this item.
  assert.equal(await myClaim(state.itemId), undefined)
})
When('he answers the verification question with {string}', (answer: string) => {
  state.answer = answer
})
When('I answer the verification question correctly', () => {
  state.answer = 'Panda'
})
When(/^(?:he submits the claim|I submit my claim)$/, async () => {
  await claim(state.itemId, state.answer)
})
When('I try to claim {string}', async (title: string) => {
  await claim(itemByTitle(title)!.id, 'Panda')
})

Then('my claim is submitted for Student Affairs approval', async () => {
  assert.equal(state.error, '')
  const data = await as('Admin', () => request<ClaimRow[]>('GET', '/api/claims'))
  assert.equal(data.filter((c) => c.status === 'Pending').length, 1)
})
Then(/^the claim (?:status is|status changes to|is created with the status) "([^"]*)"$/, (status: string) => {
  assert.equal(state.error, '')
  assert.equal(tables.claims.find((c) => c.item_id === state.itemId)?.status, status)
})
Then('{word} sees a message saying his claim is waiting for admin review', async (name: string) => {
  const mine = await as(name, () => myClaim(state.itemId))
  assert.equal(mine?.status, 'Pending')
  assert.match(en.claims.status.Pending, /review/)
})
Then('the item {string} is still available to be claimed', async (title: string) => {
  await as('Another student', () => claim(itemByTitle(title)!.id, 'Panda'))
  assert.equal(state.error, '')
})
Then('my claim is not accepted', () => {
  assert.notEqual(state.error, '')
})
Then('I see a message that this item has already been claimed', () => {
  assert.match(errorMessage(), /already been claimed/)
})

// Review and return

When('{word} opens the list of pending claims', async (name: string) => {
  const data = await as(name, () => request<ClaimRow[]>('GET', '/api/claims'))
  assert.ok(data.some((c) => c.status === 'Pending'))
})
When("{word} approves {word}'s claim on {string}", async (admin: string, claimant: string, title: string) => {
  await as(admin, () => approve(itemByTitle(title)!.id, claimant))
})
When('I mark {string} as returned', async (title: string) => {
  await markReturned(itemByTitle(title)!.id)
  assert.equal(state.error, '')
})

Then('the item {string} is not yet marked as {string}', (title: string, status: string) => {
  assert.notEqual(itemByTitle(title)!.status, status)
})
Then('{word} is notified that his claim was approved', async (name: string) => {
  // There is no push notification: the item card shows the student the new status.
  const mine = await as(name, () => myClaim(state.itemId))
  assert.equal(mine?.status, 'Approved')
  assert.match(en.claims.status.Approved, /Approved/)
})

// Search

When('a student searches the feed for {string}', async (term: string) => {
  state.results = await as('Another student', () => feed({ search: term }))
})
When('she searches for {string}', async (term: string) => {
  state.results = await feed({ search: term })
})
Then('{string} does not appear in the search results', (title: string) => {
  assert.ok(!state.results.some((i) => i.title === title))
})
Then('the search results do not include {string}', (title: string) => {
  assert.ok(!state.results.some((i) => i.title === title))
})
Then('she sees a message saying no matching items were found', () => {
  // The feed shows home.noResults when a search returns nothing.
  assert.equal(state.results.length, 0)
  assert.match(en.home.noResults.title, /No matching/)
})
