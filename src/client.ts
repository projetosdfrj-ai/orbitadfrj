import {createClient} from '@supabase/supabase-js';
declare global {interface Window {ORB_CONFIG:{supabaseUrl:string;supabasePublishableKey:string}}}
const config=window.ORB_CONFIG;
if(!config?.supabaseUrl||!config.supabasePublishableKey||config.supabaseUrl.includes('SEU-PROJETO'))throw Error('Configure config.js com o projeto Supabase da empresa.');
if(config.supabasePublishableKey.startsWith('sb_secret_'))throw Error('Use somente uma chave publishable, nunca secret.');
// Legacy anon JWTs are accepted only if their role is anon.
if(config.supabasePublishableKey.startsWith('eyJ')){try{if(JSON.parse(atob(config.supabasePublishableKey.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role!=='anon')throw Error('bad')}catch{throw Error('Chave inválida. Use a chave publishable/anon.')}}
export const sb=createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{flowType:'implicit',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
export async function currentUser(){const {data,error}=await sb.auth.getUser();if(error||!data.user)throw Error('Entre para continuar.');const {data:m,error:e}=await sb.from('orbita_memberships').select('active').eq('user_id',data.user.id).maybeSingle();if(e||!m?.active)throw Error('Seu acesso ainda não foi liberado pelo TI.');return data.user}
// Papel de admin (05-admin.sql). Antes da migracao a coluna nao existe: trata como nao-admin.
// Conta criada pelo admin com senha temporaria (07-criar-usuario.sql): troca obrigatoria.
export async function mustChangePassword(){const {data:u}=await sb.auth.getUser();if(!u.user)return false;const {data,error}=await sb.from('orbita_memberships').select('must_change_password').eq('user_id',u.user.id).maybeSingle();return !error&&!!(data as any)?.must_change_password}
export async function isAdmin(){const {data:u}=await sb.auth.getUser();if(!u.user)return false;const {data,error}=await sb.from('orbita_memberships').select('is_admin').eq('user_id',u.user.id).maybeSingle();return !error&&!!(data as any)?.is_admin}
