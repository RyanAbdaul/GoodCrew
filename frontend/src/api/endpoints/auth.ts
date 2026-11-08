import { apiRequest } from '../client'
import type {
  AuthResponse,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  UserResponse,
} from '../types'

export const authApi = {
  register(input: RegisterInput) {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: input,
      auth: false,
    })
  },

  login(input: LoginInput) {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: input,
      auth: false,
    })
  },

  refresh(input: RefreshTokenInput) {
    return apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: input,
      auth: false,
    })
  },

  exchangeOAuth(code: string) {
    return apiRequest<AuthResponse>('/auth/oauth/exchange', {
      method: 'POST',
      body: { code },
      auth: false,
    })
  },

  me(signal?: AbortSignal) {
    return apiRequest<UserResponse>('/auth/me', { signal })
  },
}
