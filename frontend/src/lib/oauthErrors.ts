/**
 * Maps the short error codes the backend forwards from the GitHub handshake
 * (`OAuth2LoginFailureHandler`) to messages a user can act on.
 */
const oauthErrorMessages: Record<string, string> = {
  access_denied: 'GitHub sign-in was cancelled. You can retry or use your password.',
  account_conflict:
    'That email is already linked to another sign-in method. Use your password instead.',
  email_not_found:
    'Your GitHub account has no verified email address. Add one to GitHub and try again.',
  email_permission_missing:
    'GitHub sign-in is misconfigured on the server (the GitHub App cannot read email addresses). Use your password until it is fixed.',
  invalid_client:
    'GitHub sign-in is not configured on the server yet. Use your password until it is fixed.',
  invalid_token_response:
    'GitHub sign-in could not be completed because GitHub sent an unexpected reply. Please try again.',
  authorization_request_not_found: 'That sign-in attempt expired. Please try again.',
  incorrect_client_credentials:
    'GitHub sign-in is misconfigured on the server (the client secret is wrong). Use your password until it is fixed.',
  redirect_uri_mismatch:
    'GitHub sign-in is misconfigured on the server (the callback URL does not match). Use your password until it is fixed.',
  bad_verification_code: 'That GitHub sign-in code expired or was already used. Please try again.',
}

export const genericOAuthErrorMessage =
  'GitHub sign-in did not complete. Try again or use your password.'

export const missingOAuthCodeMessage = 'The sign-in code is missing.'

export function oauthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null
  return oauthErrorMessages[code] ?? genericOAuthErrorMessage
}
