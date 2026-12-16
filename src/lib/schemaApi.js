import { apiRequest } from './api'
export const getSchema = () => apiRequest('/schema')
export async function addRosterMember(schema, member) { const created=await apiRequest('/roster',{method:'POST',body:JSON.stringify(member)});return {...schema,roster:[...schema.roster,created]} }
export async function deleteRosterMember(schema,id) { await apiRequest(`/roster/${encodeURIComponent(id)}`,{method:'DELETE'});return {...schema,roster:schema.roster.filter(x=>String(x.id)!==String(id))} }
export async function updateRosterMember(schema,id,changes) { const updated=await apiRequest(`/roster/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(changes)});return {...schema,roster:schema.roster.map(x=>String(x.id)===String(id)?updated:x)} }
