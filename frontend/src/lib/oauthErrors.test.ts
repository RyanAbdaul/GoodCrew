import { describe, expect, it } from 'vitest'
import { genericOAuthErrorMessage, missingOAuthCodeMessage, oauthErrorMessage } from './oauthErrors'

describe('oauthErrorMessage', () => {
  it('explains a missing server client secret', () => {
    expect(oauthErrorMessage('invalid_client')).toContain('not configured')
  })

  it('explains a cancelled consent screen', () => {
    expect(oauthErrorMessage('access_denied')).toContain('cancelled')
  })

  it('explains an email that is already linked elsewhere', () => {
    expect(oauthErrorMessage('account_conflict')).toContain('another sign-in method')
  })

  it('explains GitHub token-exchange errors forwarded by the backend', () => {
    expect(oauthErrorMessage('incorrect_client_credentials')).toContain('client secret')
    expect(oauthErrorMessage('redirect_uri_mismatch')).toContain('callback URL')
    expect(oauthErrorMessage('bad_verification_code')).toContain('expired')
    expect(oauthErrorMessage('email_permission_missing')).toContain('cannot read email addresses')
  })

  it('falls back for codes it does not know', () => {
    expect(oauthErrorMessage('something_new')).toBe(genericOAuthErrorMessage)
  })

  it('returns null when there is no code', () => {
    expect(oauthErrorMessage(null)).toBeNull()
    expect(oauthErrorMessage('')).toBeNull()
  })

  it('exposes a message for a missing exchange code', () => {
    expect(missingOAuthCodeMessage).toContain('missing')
  })
})
