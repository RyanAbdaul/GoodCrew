import { describe, expect, it } from 'vitest'
import { initials, pluralize, roleLabel } from './format'

describe('initials', () => {
  it('uses the first letters of the first and last name', () => {
    expect(initials('Ryan Carter')).toBe('RC')
  })

  it('uses two letters for a single name', () => {
    expect(initials('Ahmed')).toBe('AH')
  })

  it('handles blank input', () => {
    expect(initials('   ')).toBe('?')
  })
})

describe('pluralize', () => {
  it('keeps the singular for one', () => {
    expect(pluralize(1, 'member')).toBe('member')
  })

  it('adds an s by default', () => {
    expect(pluralize(2, 'member')).toBe('members')
  })
})

describe('roleLabel', () => {
  it('maps backend roles to readable labels', () => {
    expect(roleLabel('TEAM_LEAD')).toBe('Team Lead')
    expect(roleLabel('QA_ENGINEER')).toBe('QA Engineer')
  })
})
