import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,BarChart3,Users,Layers,MessageSquare,Search,Trash2,ShieldCheck,ShieldOff,UserX,UserCheck,UserPlus,Copy,Check,X,RefreshCw} from 'lucide-react';
import {sb} from './client';
import ThemeToggle from './ThemeToggle';

/* Painel de admin. Tudo passa pelas funcoes orbita_admin_* (05-admin.sql), que
   conferem no banco se quem chama e admin: esconder a tela nao e a seguranca. */

type U={id:string;email:string;name:string|null;role:string|null;photo_path:string|null;active:boolean;is_admin:boolean;member:boolean;created_at:string;last_sign_in_at:string|null;entries:number;comments:number};
type Invite={email:string;is_admin:boolean;created_at:string};
type Entry={id:string;title:string;type:string;status:string;author_id:string;created_at:string;image_path:string|null};
type Comment={id:string;entry_id:string;entry_title:string;author:string;body:string;created_at:string};
type Tab='geral'|'pessoas'|'conteudo'|'comentarios';

const date=(s?:string|null)=>s?new Date(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}):'nunca';
const ago=(s?:string|null)=>{if(!s)return 'nunca entrou';const d=Math.floor((Date.now()-new Date(s).getTime())/864e5);return d<1?'hoje':d===1?'ontem':d<30?`há ${d} dias`:date(s)};
const initials=(n:string)=>n.split(/[\s@.]+/).filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('');
async function call<T>(fn:string,args?:any):Promise<T>{const {data,error}=await sb.rpc(fn,args);if(error)throw Error(error.message);return data as T}

export default function Admin({onClose,myId}:{onClose:()=>void;myId:string}){
 const[tab,setTab]=useState<Tab>('geral');
 const[toast,setToast]=useState<{msg:string;bad?:boolean}|null>(null);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),3800);return()=>clearTimeout(t)},[toast]);
 const say=(msg:string,bad=false)=>setToast({msg,bad});
 const tabs:[Tab,string,any][]=[['geral','Visão geral',BarChart3],['pessoas','Pessoas',Users],['conteudo','Conteúdo',Layers],['comentarios','Comentários',MessageSquare]];
 return <div className="admin">
  <header className="admin-top">
   <button className="admin-back" onClick={onClose}><ArrowLeft size={16}/> Voltar ao hub</button>
   <img src="/df-orbita.svg" alt="Órbita" className="admin-logo"/>
   <ThemeToggle/>
  </header>
  <div className="admin-wrap">
   <div className="heading-row admin-heading"><div><p className="eyebrow">ADMINISTRAÇÃO</p><h1>Painel da Órbita.</h1><p className="intro">Pessoas, conteúdo e o pulso da plataforma em um só lugar.</p></div></div>
   <nav className="admin-tabs" role="tablist">{tabs.map(([k,l,I])=><button key={k} role="tab" aria-selected={tab===k} className={tab===k?'on':''} onClick={()=>setTab(k)}><I size={16}/>{l}</button>)}</nav>
   {tab==='geral'&&<Overview/>}
   {tab==='pessoas'&&<People myId={myId} say={say}/>}
   {tab==='conteudo'&&<Content say={say}/>}
   {tab==='comentarios'&&<Comments say={say}/>}
  </div>
  {toast&&<div className={'admin-toast'+(toast.bad?' bad':'')} role="status">{toast.msg}</div>}
 </div>
}

/* ---------------- visao geral ---------------- */
function Overview(){
 const[m,setM]=useState<any>(null),[err,setErr]=useState('');
 useEffect(()=>{call<any>('orbita_admin_metrics').then(setM).catch(e=>setErr(e.message))},[]);
 if(err)return <p className="error">{err}</p>;
 if(!m)return <Loading/>;
 const r=m.reactions||{};
 const months=(m.byMonth||[]).map((x:any)=>({label:new Date(x.month+'-15').toLocaleDateString('pt-BR',{month:'short'}).replace('.',''),full:new Date(x.month+'-15').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),value:x.entries,extra:x.comments}));
 const types=['Ideia','Prompt','Referência','Dica','Pedido de ajuda'].map(t=>({label:t,value:m.byType?.[t]||0}));
 const status=['Ainda não usada','Disponível para desenvolver','Para testar','Já deu certo'].map(t=>({label:t,value:m.byStatus?.[t]||0}));
 return <div className="admin-grid">
  <section className="admin-tiles">
   <Tile n={m.users.active} l="pessoas ativas" s={`${m.users.seen30} entraram nos últimos 30 dias`}/>
   <Tile n={m.users.inactive} l="inativas" s={`${m.users.pending} contas sem acesso liberado`}/>
   <Tile n={m.invites} l="convites pendentes" s={`${m.users.admins} ${m.users.admins===1?'admin':'admins'} na equipe`}/>
   <Tile n={m.entries} l="contribuições" s={`${m.comments} comentários`}/>
   <Tile n={r.likes||0} l="curtidas" s={`${r.saves||0} salvamentos`}/>
   <Tile n={r.ratings||0} l="avaliações" s={`${r.collaborations||0} pedidos para colaborar`}/>
  </section>
  <section className="admin-card wide"><h3>Contribuições por mês</h3><p className="admin-sub">Últimos 12 meses · passe o mouse para ver comentários do mês</p><Columns data={months}/></section>
  <section className="admin-card"><h3>Por tipo</h3><Bars data={types}/></section>
  <section className="admin-card"><h3>Por status</h3><Bars data={status}/></section>
  <section className="admin-card"><h3>Quem mais contribui</h3><Rank rows={(m.topContributors||[]).map((x:any)=>[x.name,`${x.entries} ${x.entries===1?'card':'cards'}`])} empty="Ninguém contribuiu ainda."/></section>
  <section className="admin-card"><h3>Mais bem avaliados</h3><Rank rows={(m.topRated||[]).map((x:any)=>[x.title,`★ ${x.average} · ${x.votes} ${x.votes===1?'voto':'votos'}`])} empty="Nenhuma avaliação ainda."/></section>
 </div>
}
const Tile=({n,l,s}:{n:number;l:string;s:string})=><div className="admin-tile"><strong>{n}</strong><span>{l}</span><small>{s}</small></div>;
function Columns({data}:{data:{label:string;full:string;value:number;extra:number}[]}){
 const max=Math.max(1,...data.map(d=>d.value));
 return <div className="chart-cols" role="img" aria-label={'Contribuições por mês: '+data.map(d=>`${d.full}: ${d.value}`).join('; ')}>
  {data.map((d,i)=><div className="col" key={i} tabIndex={0}>
   <span className="tip"><b>{d.value}</b> {d.value===1?'contribuição':'contribuições'}<br/>{d.extra} {d.extra===1?'comentário':'comentários'} · {d.full}</span>
   <i style={{height:`${d.value/max*100}%`}} data-zero={d.value===0||undefined}/>
   {(i===data.length-1||d.value===max&&d.value>0)&&<em>{d.value}</em>}
   <label>{d.label}</label>
  </div>)}
 </div>
}
function Bars({data}:{data:{label:string;value:number}[]}){
 const max=Math.max(1,...data.map(d=>d.value));
 return <div className="chart-bars">{data.map(d=><div className="bar" key={d.label} title={`${d.label}: ${d.value}`}><span>{d.label}</span><div><i style={{width:`${d.value/max*100}%`}} data-zero={d.value===0||undefined}/></div><b>{d.value}</b></div>)}</div>
}
const Rank=({rows,empty}:{rows:[string,string][];empty:string})=>rows.length?<ol className="admin-rank">{rows.map(([a,b],i)=><li key={i}><span>{a}</span><small>{b}</small></li>)}</ol>:<p className="admin-empty">{empty}</p>;
const Loading=()=><div className="admin-loading"><RefreshCw size={18}/> Carregando...</div>;

/* ---------------- pessoas ---------------- */
function People({myId,say}:{myId:string;say:(m:string,b?:boolean)=>void}){
 const[users,setUsers]=useState<U[]|null>(null),[invites,setInvites]=useState<Invite[]>([]),[q,setQ]=useState(''),[filter,setFilter]=useState('todos'),[busy,setBusy]=useState(''),[confirm,setConfirm]=useState<string|null>(null),[photos,setPhotos]=useState<Record<string,string>>({});
 async function load(){try{const[u,i]=await Promise.all([call<U[]>('orbita_admin_users'),call<Invite[]>('orbita_admin_invites')]);setUsers(u);setInvites(i);
  const paths=u.map(x=>x.photo_path).filter(Boolean) as string[];
  if(paths.length){const {data}=await sb.storage.from('orbita-images').createSignedUrls(paths,3600);const map:Record<string,string>={};(data||[]).forEach(d=>{if(d.signedUrl&&d.path)map[d.path]=d.signedUrl});setPhotos(map)}
 }catch(e:any){say(e.message,true)}}
 useEffect(()=>{load()},[]);
 async function act(id:string,fn:string,args:any,msg:string){setBusy(id);setConfirm(null);try{await call(fn,args);say(msg);await load()}catch(e:any){say(e.message,true)}finally{setBusy('')}}
 const[created,setCreated]=useState<{email:string;password:string}|null>(null),[copied,setCopied]=useState(false);
 async function create(e:any){e.preventDefault();const f=new FormData(e.target),email=String(f.get('email')||'').trim();setBusy('create');setCreated(null);setCopied(false);
  try{const r=await call<{email:string;password:string}>('orbita_admin_create_user',{address:email,admin:f.get('admin')==='on'});e.target.reset();setCreated(r);say(`Usuário ${r.email} criado.`);await load()}catch(e:any){say(e.message,true)}finally{setBusy('')}}
 async function copy(){if(!created)return;try{await navigator.clipboard.writeText(`Acesso à Órbita\nEndereço: ${location.origin}\nUsuário: ${created.email}\nSenha temporária: ${created.password}\nNo primeiro acesso, o sistema pede para trocar a senha.`);setCopied(true)}catch{say('Não foi possível copiar. Selecione e copie manualmente.',true)}}
 const list=useMemo(()=>(users||[]).filter(u=>{
  const st=!u.member?'sem':u.active?'ativo':'inativo';
  if(filter==='admins'?!u.is_admin:filter!=='todos'&&filter!==st)return false;
  const s=q.trim().toLowerCase();return !s||[u.name,u.email,u.role].some(v=>v?.toLowerCase().includes(s));
 }),[users,q,filter]);
 if(!users)return <Loading/>;
 const count=(k:string)=>users.filter(u=>k==='admins'?u.is_admin:k==='todos'||(!u.member?'sem':u.active?'ativo':'inativo')===k).length;
 return <div className="admin-stack">
  <section className="admin-card">
   <h3><UserPlus size={17}/> Criar usuário</h3>
   <p className="admin-sub">A conta é criada na hora, com uma senha temporária. Nenhum e-mail é enviado: copie os dados e passe para a pessoa. No primeiro acesso, ela é obrigada a trocar a senha.</p>
   <form className="admin-invite" onSubmit={create}><input name="email" type="email" required placeholder="nome@empresa.com.br" aria-label="E-mail"/><label className="admin-check"><input type="checkbox" name="admin"/> Criar como admin</label><button className="primary" disabled={busy==='create'}>{busy==='create'?'Criando...':'Criar usuário'}</button></form>
   {created&&<div className="admin-created" role="status"><div><small>Usuário</small><code>{created.email}</code></div><div><small>Senha temporária</small><code>{created.password}</code></div><button className="primary" onClick={copy}>{copied?<><Check size={15}/> Copiado</>:<><Copy size={15}/> Copiar usuário e senha</>}</button><button aria-label="Fechar" title="Fechar (a senha não poderá ser vista de novo)" onClick={()=>setCreated(null)}><X size={15}/></button><p>Esta senha aparece só agora. Depois de fechar, não dá para ver de novo.</p></div>}
   {invites.length>0&&<ul className="admin-invites">{invites.map(i=><li key={i.email}><span>{i.email}{i.is_admin&&<em className="tag is-admin">admin</em>}</span><small>convidado em {date(i.created_at)}</small><button aria-label={'Cancelar convite de '+i.email} title="Cancelar convite" onClick={()=>act(i.email,'orbita_admin_cancel_invite',{address:i.email},'Convite cancelado.')}><X size={15}/></button></li>)}</ul>}
  </section>
  <section className="admin-card">
   <div className="admin-toolbar">
    <div className="admin-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar por nome, e-mail ou função" aria-label="Buscar pessoas"/></div>
    <div className="admin-filters">{[['todos','Todos'],['ativo','Ativos'],['inativo','Inativos'],['sem','Sem acesso'],['admins','Admins']].map(([k,l])=><button key={k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{l} <b>{count(k)}</b></button>)}</div>
   </div>
   <div className="admin-table" role="table">
    <div className="row head" role="row"><span>Pessoa</span><span>Situação</span><span>Atividade</span><span>Último acesso</span><span/></div>
    {list.map(u=>{const me=u.id===myId,name=u.name||u.email.split('@')[0];return <div className={'row'+(u.member&&!u.active?' off':'')} role="row" key={u.id}>
     <span className="who">{u.photo_path&&photos[u.photo_path]?<img src={photos[u.photo_path]} alt=""/>:<i>{initials(name)}</i>}<span><b>{name}{me&&<em className="tag">você</em>}</b><small>{u.email}{u.role?' · '+u.role:''}</small></span></span>
     <span>{!u.member?<em className="tag muted">sem acesso</em>:u.active?<em className="tag ok">ativo</em>:<em className="tag off">inativo</em>}{u.is_admin&&<em className="tag is-admin">admin</em>}</span>
     <span className="num">{u.entries} cards · {u.comments} coment.</span>
     <span className="num">{ago(u.last_sign_in_at)}</span>
     <span className="acts">{confirm===u.id?<span className="admin-confirm">Inativar {name}? <button className="danger" onClick={()=>act(u.id,'orbita_admin_set_active',{target:u.id,value:false},`${name} foi inativado(a) e desconectado(a).`)}>Inativar</button><button onClick={()=>setConfirm(null)}>Cancelar</button></span>:<>
      {u.member&&u.active?<button disabled={me||busy===u.id} onClick={()=>setConfirm(u.id)} title={me?'Você não pode inativar a própria conta':'Inativar acesso'}><UserX size={15}/> Inativar</button>
       :<button disabled={busy===u.id} onClick={()=>act(u.id,'orbita_admin_set_active',{target:u.id,value:true},`Acesso de ${name} ${u.member?'reativado':'liberado'}.`)}><UserCheck size={15}/> {u.member?'Reativar':'Liberar'}</button>}
      {u.member&&u.active&&(u.is_admin?<button disabled={me||busy===u.id} title={me?'Você não pode remover o próprio papel de admin':'Remover admin'} onClick={()=>act(u.id,'orbita_admin_set_admin',{target:u.id,value:false},`${name} não é mais admin.`)}><ShieldOff size={15}/> Remover admin</button>
       :<button disabled={busy===u.id} onClick={()=>act(u.id,'orbita_admin_set_admin',{target:u.id,value:true},`${name} agora é admin.`)}><ShieldCheck size={15}/> Tornar admin</button>)}
     </>}</span>
    </div>})}
    {!list.length&&<p className="admin-empty">Ninguém encontrado com esse filtro.</p>}
   </div>
  </section>
 </div>
}

/* ---------------- conteudo ---------------- */
function Content({say}:{say:(m:string,b?:boolean)=>void}){
 const[rows,setRows]=useState<Entry[]|null>(null),[names,setNames]=useState<Record<string,string>>({}),[q,setQ]=useState(''),[type,setType]=useState(''),[confirm,setConfirm]=useState<string|null>(null);
 async function load(){const[e,p]=await Promise.all([sb.from('orbita_entries').select('id,title,type,status,author_id,created_at,image_path').order('created_at',{ascending:false}),sb.from('orbita_profiles').select('id,name')]);
  if(e.error)return say(e.error.message,true);setRows(e.data as Entry[]);const n:Record<string,string>={};(p.data||[]).forEach((x:any)=>n[x.id]=x.name);setNames(n)}
 useEffect(()=>{load()},[]);
 async function remove(x:Entry){setConfirm(null);try{
  const {error,count}=await sb.from('orbita_entries').delete({count:'exact'}).eq('id',x.id);if(error)throw Error(error.message);if(!count)throw Error('Não foi possível excluir: confira se a migração 05-admin.sql foi aplicada.');
  if(x.image_path)await sb.storage.from('orbita-images').remove([x.image_path]);
  say(`"${x.title}" foi excluído, com seus comentários.`);await load()}catch(e:any){say(e.message,true)}}
 if(!rows)return <Loading/>;
 const s=q.trim().toLowerCase(),list=rows.filter(r=>(!type||r.type===type)&&(!s||r.title.toLowerCase().includes(s)||(names[r.author_id]||'').toLowerCase().includes(s)));
 return <section className="admin-card">
  <div className="admin-toolbar">
   <div className="admin-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar por título ou autor" aria-label="Buscar conteúdo"/></div>
   <div className="admin-filters">{['','Ideia','Prompt','Referência','Dica','Pedido de ajuda'].map(t=><button key={t} className={type===t?'on':''} onClick={()=>setType(t)}>{t||'Todos'} <b>{t?rows.filter(r=>r.type===t).length:rows.length}</b></button>)}</div>
  </div>
  <div className="admin-table is-content" role="table">
   <div className="row head" role="row"><span>Título</span><span>Tipo</span><span>Autor</span><span>Criado em</span><span/></div>
   {list.map(x=><div className="row" role="row" key={x.id}>
    <span className="who"><span><b>{x.title}</b><small>{x.status}</small></span></span>
    <span><em className="tag">{x.type}</em></span>
    <span>{names[x.author_id]||'Criativo da equipe'}</span>
    <span className="num">{date(x.created_at)}</span>
    <span className="acts">{confirm===x.id?<span className="admin-confirm">Excluir de vez? <button className="danger" onClick={()=>remove(x)}>Excluir</button><button onClick={()=>setConfirm(null)}>Cancelar</button></span>:<button onClick={()=>setConfirm(x.id)}><Trash2 size={15}/> Excluir</button>}</span>
   </div>)}
   {!list.length&&<p className="admin-empty">Nenhuma contribuição encontrada.</p>}
  </div>
 </section>
}

/* ---------------- comentarios ---------------- */
function Comments({say}:{say:(m:string,b?:boolean)=>void}){
 const[rows,setRows]=useState<Comment[]|null>(null),[q,setQ]=useState(''),[confirm,setConfirm]=useState<string|null>(null);
 const load=()=>call<Comment[]>('orbita_admin_comments').then(setRows).catch(e=>say(e.message,true));
 useEffect(()=>{load()},[]);
 async function remove(c:Comment){setConfirm(null);const {error,count}=await sb.from('orbita_comments').delete({count:'exact'}).eq('id',c.id);if(error||!count)return say(error?.message||'Não foi possível excluir.',true);say('Comentário excluído.');load()}
 if(!rows)return <Loading/>;
 const s=q.trim().toLowerCase(),list=rows.filter(c=>!s||[c.body,c.author,c.entry_title].some(v=>v.toLowerCase().includes(s)));
 return <section className="admin-card">
  <div className="admin-toolbar"><div className="admin-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar no texto, autor ou card" aria-label="Buscar comentários"/></div><small className="admin-sub">Os 500 mais recentes</small></div>
  <ul className="admin-comments">{list.map(c=><li key={c.id}>
   <div><b>{c.author}</b> <small>em “{c.entry_title}” · {date(c.created_at)}</small><p>{c.body}</p></div>
   {confirm===c.id?<span className="admin-confirm">Excluir? <button className="danger" onClick={()=>remove(c)}>Excluir</button><button onClick={()=>setConfirm(null)}>Cancelar</button></span>:<button className="icon" aria-label="Excluir comentário" title="Excluir comentário" onClick={()=>setConfirm(c.id)}><Trash2 size={15}/></button>}
  </li>)}{!list.length&&<p className="admin-empty">Nenhum comentário encontrado.</p>}</ul>
 </section>
}
