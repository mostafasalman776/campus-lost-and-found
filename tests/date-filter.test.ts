
import { describe, expect, it } from 'vitest'
import { feedConditions } from '../src/features/found-items/services/feedQuery'

const noFilters = {
  search: '', category: '', location: '', sort: 'newest',
  mineOnly: false, kind: 'found', from: '', to: '', page: 1,
} as const

const dateConditions = (from: string, to: string) =>
  feedConditions({ ...noFilters, from, to }, 'me').filter((c) => c.columns.includes('date_found'))

describe('SCRUM-21 date filter', () => {
  it('adds nothing when both dates are empty', () => {
    expect(dateConditions('', '')).toEqual([])
  })

  it('includes both ends of the range', () => {
    expect(dateConditions('2026-12-01', '2026-12-05')).toEqual([
      { columns: ['date_found'], op: '>=', value: '2026-12-01' },
      { columns: ['date_found'], op: '<=', value: '2026-12-05' },
    ])
  })
})
