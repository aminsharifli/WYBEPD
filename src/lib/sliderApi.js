import { apiRequest } from './api'
export const listSlides = () => apiRequest('/slider')
export const addSlide = (photo) => apiRequest('/slider', { method: 'POST', body: JSON.stringify({ photo }) })
export const deleteSlide = (id) => apiRequest(`/slider/${encodeURIComponent(id)}`, { method: 'DELETE' })
