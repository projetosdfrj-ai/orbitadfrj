import {sb,currentUser} from './client';
import {imageType,MAX_IMAGE_BYTES} from './lib/image-upload';
const nativeFetch=window.fetch.bind(window);
function checked<T extends {error:any;data:any}>(r:T){if(r.error)throw Error(r.error.message||'Falha na operação.');return r.data}
async function rows(table:string){const out:any[]=[];for(let page=0;;page++){const q=sb.from(table).select('*').order('id').range(page*500,page*500+499);const data=checked(await q)||[];out.push(...data);if(data.length<500)break}return out}
const bucket=()=>sb.storage.from('orbita-images');
async function imageUrl(path:string|null){if(!path)return null;const data=checked(await bucket().createSignedUrl(path,3600));return data?.signedUrl||null}
async function upload(file:FormDataEntryValue|null,uid:string){if(!(file instanceof File)||!file.size)return null;if(file.size>MAX_IMAGE_BYTES)throw Error('A imagem deve ter até 8 MB.');const bytes=new Uint8Array(await file.arrayBuffer());const type=imageType(bytes);if(!type)throw Error('Envie JPG, PNG, WebP ou GIF.');const path=uid+'/'+crypto.randomUUID();checked(await bucket().upload(path,bytes,{contentType:type,upsert:false}));return path}
async function remove(path:string|null){if(path)await bucket().remove([path])}
async function profiles(){return rows('orbita_profiles')}
async function entryView(e:any,uid:string,people:any[]){const p=people.find(p=>p.id===e.author_id);return {id:e.id,authorId:e.author_id,author:p?.name||'Criativo da equipe',authorPhoto:await imageUrl(p?.photo_path),canDelete:e.author_id===uid,title:e.title,content:e.content,type:e.type,category:e.category,tool:e.tool,tags:e.tags,url:e.url,status:e.status,imageUrl:await imageUrl(e.image_path),date:e.created_at,updatedAt:e.updated_at,sample:false}}
export function installAPI(){window.fetch=(async(input:any,init:any={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return nativeFetch(input,init);try{const data=await api(url,init);return Response.json(data)}catch(e:any){return Response.json({error:e.message||'Falha na operação.'},{status:e.status||400})}}) as typeof fetch}
async function api(url:URL,init:any){const u=await currentUser(),method=init.method||'GET',path=url.pathname,id=url.searchParams.get('id');
 if(path==='/api/entries'){
  if(method==='GET'){const [list,people]=await Promise.all([rows('orbita_entries'),profiles()]);return Promise.all(list.map(e=>entryView(e,u.id,people)))}
  if(method==='DELETE'){const old=checked(await sb.from('orbita_entries').select('*').eq('id',id).single());if(old.author_id!==u.id)throw Error('Só o autor pode excluir.');const deleted=checked(await sb.from('orbita_entries').delete().eq('id',id).select('id'));if(!deleted?.length)throw Error('Não foi possível excluir.');await remove(old.image_path);return {deleted:true,id}}
  const form=init.body as FormData;let old:any=null;if(method==='PATCH'){old=checked(await sb.from('orbita_entries').select('*').eq('id',id).single());if(old.author_id!==u.id)throw Error('Só o autor pode editar.')}
  const fields=['title','content','type','category','tool','tags','url','status'];const data:any=Object.fromEntries(fields.map(k=>[k,String(form.get(k)||'').trim()]));let fresh:string|null=null;try{fresh=await upload(form.get('image'),u.id);data.image_path=fresh||((form.get('removeImage')==='1')?null:old?.image_path||null);data.author_id=u.id;const entry=checked(await (old?sb.from('orbita_entries').update(data).eq('id',id!):sb.from('orbita_entries').insert(data)).select().single());if(old?.image_path&&old.image_path!==data.image_path)await remove(old.image_path);return entryView(entry,u.id,await profiles())}catch(e){await remove(fresh);throw e}
 }
 if(path==='/api/profile'){
  if(method==='GET'){const who=id||u.id;const p=checked(await sb.from('orbita_profiles').select('*').eq('id',who).maybeSingle());if(!p&&who!==u.id)throw Error('Este criativo ainda não criou um perfil.');return {id:who,name:p?.name||u.email?.split('@')[0]||'Criativo',role:p?.role||'',bio:p?.bio||'',photo:await imageUrl(p?.photo_path),configured:!!p,isOwn:who===u.id}}
  const form=init.body as FormData;const old=checked(await sb.from('orbita_profiles').select('*').eq('id',u.id).maybeSingle());let fresh:string|null=null;try{fresh=await upload(form.get('photo'),u.id);const data={id:u.id,name:String(form.get('name')||'').trim(),role:String(form.get('role')||'').trim(),bio:String(form.get('bio')||'').trim(),photo_path:fresh||(form.get('removePhoto')==='1'?null:old?.photo_path||null)};checked(await sb.from('orbita_profiles').upsert(data));if(old?.photo_path&&old.photo_path!==data.photo_path)await remove(old.photo_path);return {id:u.id,name:data.name,role:data.role,bio:data.bio,photo:await imageUrl(data.photo_path),configured:true,isOwn:true}}catch(e){await remove(fresh);throw e}
 }
 if(path==='/api/comments'){
  if(method==='GET'){const list=checked(await sb.from('orbita_comments').select('*').eq('entry_id',id).order('created_at'));const people=await profiles();return Promise.all((list||[]).map(async(c:any)=>{const p=people.find(p=>p.id===c.author_id);return {id:c.id,entryId:c.entry_id,authorId:c.author_id,author:p?.name||'Criativo da equipe',authorPhoto:await imageUrl(p?.photo_path),body:c.body,createdAt:c.created_at}}))}
  const d=JSON.parse(init.body);const c=checked(await sb.from('orbita_comments').insert({entry_id:d.entryId,author_id:u.id,body:d.body}).select().single());const p=checked(await sb.from('orbita_profiles').select('*').eq('id',u.id).maybeSingle());return {id:c.id,entryId:c.entry_id,authorId:u.id,author:p?.name||'Criativo da equipe',authorPhoto:await imageUrl(p?.photo_path),body:c.body,createdAt:c.created_at}
 }
 if(path==='/api/reactions'){
  if(method==='POST'){const d=JSON.parse(init.body);if(d.kind!=='rating'&&!d.value)checked(await sb.from('orbita_reactions').delete().eq('entry_id',d.entryId).eq('user_id',u.id).eq('kind',d.kind));else checked(await sb.from('orbita_reactions').upsert({entry_id:d.entryId,user_id:u.id,kind:d.kind,value:d.kind==='rating'?d.value:1},{onConflict:'entry_id,user_id,kind'}))}
  return checked(await sb.rpc('orbita_social'))||{}
 }
 throw Error('Operação não encontrada.');
}
