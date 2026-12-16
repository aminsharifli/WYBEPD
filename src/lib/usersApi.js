import { apiRequest } from './api'
export const listUsers = () => apiRequest('/users')
export const createUser = (payload) => apiRequest('/users', { method: 'POST', body: JSON.stringify(payload) })
export const changeOwnPassword = (currentPassword, newPassword) => apiRequest('/auth/password', {
  method: 'PUT',
  body: JSON.stringify({ currentPassword, newPassword }),
})
export const deleteUser = (id) => apiRequest(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' })
