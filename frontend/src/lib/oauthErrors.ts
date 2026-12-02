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
  invalid_client:
    'GitHub sign-in is not configured on the server yet. Use your password until it is fixed.',
  invalid_token_response: 'GitHub rejected the sign-in attempt. Please try again.',
  authorization_request_not_found: 'That sign-in attempt expired. Please try again.',
}

export const genericOAuthErrorMessage =
  'GitHub sign-in did not complete. Try again or use your password.'

export const missingOAuthCodeMessage = 'The sign-in code is missing.'

export function oauthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null
  return oauthErrorMessages[code] ?? genericOAuthErrorMessage
}
