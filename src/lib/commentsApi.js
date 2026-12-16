import { apiRequest } from './api'
export const listComments=()=>apiRequest('/comments')
export const createComment=({profileId,comment,authorId})=>apiRequest('/comments',{method:'POST',body:JSON.stringify({profile_id:String(profileId),comment:comment.trim(),author_id:String(authorId),type:'comment'})})
export const createProfileLike=({profileId,authorId})=>apiRequest('/comments',{method:'POST',body:JSON.stringify({profile_id:String(profileId),comment:'',author_id:String(authorId),type:'like'})})
export async function listAnnouncements(){return (await listComments()).filter(x=>x.type==='announcement').sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))}
export const createAnnouncement=({comment,authorId,authorName,mentions})=>apiRequest('/comments',{method:'POST',body:JSON.stringify({profile_id:'global-announcements',comment:comment.trim(),author_id:String(authorId),author_name:authorName,mentions,type:'announcement'})})
export const deleteComment=(id)=>apiRequest(`/comments/${encodeURIComponent(id)}`,{method:'DELETE'})
