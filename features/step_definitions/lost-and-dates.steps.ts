import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { as, client, en, feed, itemByTitle, post, signIn, state } from './support.ts'

const titles = async (kind: 'found' | 'lost') => (await feed({ kind })).map((i) => i.title)

async function setStatus(title: string, status: 'Returned') {
  const { error } = await client.from('found_items').update({ status }).eq('id', itemByTitle(title)!.id)
  state.error = error?.message ?? ''
}

Given('{word} reports losing {string} without a photo', async (name: string, title: string) => {
  signIn(name)
  await post({ title, kind: 'lost', image_url: null, verification_question: null, verification_answer: undefined })
  assert.equal(state.error, '')
})

Given('{word} found {string} on {string} in {string}', async (name: string, title: string, date: string, category: string) => {
  await as(name, () => post({ title, date_found: date, category }))
  signIn(name)
})

When('{word} says she got {string} back', async (name: string, title: string) => {
  await as(name, () => setStatus(title, 'Returned'))
  assert.equal(state.error, '')
})

When('{word} posts the found item {string} without a verification question', async (name: string, title: string) => {
  await as(name, () => post({ title, verification_question: null, verification_answer: undefined }))
})

When('{word} tries to mark {string} as returned herself', async (name: string, title: string) => {
  await as(name, () => setStatus(title, 'Returned'))
})

When('the feed is filtered from {string} to {string}', async (from: string, to: string) => {
  state.results = await feed({ from, to })
})

When('the feed is filtered from {string} in category {string}', async (from: string, category: string) => {
  state.results = await feed({ from, category: category as 'Clothing' })
})

Then('{string} is listed under lost reports', async (title: string) => {
  assert.ok((await titles('lost')).includes(title))
})
Then('{string} is not listed under lost reports', async (title: string) => {
  assert.ok(!(await titles('lost')).includes(title))
})
Then('{string} is listed under found items', async (title: string) => {
  assert.ok((await titles('found')).includes(title))
})
Then('{string} is not listed under found items', async (title: string) => {
  assert.ok(!(await titles('found')).includes(title))
})
Then('the post is refused with {string}', (message: string) => {
  assert.equal(en.claims.errors[state.error as keyof typeof en.claims.errors], message)
})
Then('the feed shows only {string}', (title: string) => {
  assert.deepEqual(state.results.map((i) => i.title), [title])
})
