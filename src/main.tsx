import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
import './auth.css';
import 'lenis/dist/lenis.css';
import './theme.css';
import './admin.css';
import {initMotion,pixelOut} from './motion';
import ThemeToggle from './ThemeToggle';
// Config is loaded before the application. All production code is bundled locally.
async function boot(){
 const root=createRoot(document.getElementById('root')!);
 initMotion();
 try{const [{default:Hub},{sb,currentUser,isAdmin,mustChangePassword},{installAPI},{default:Admin}]=await Promise.all([import('./Hub'),import('./client'),import('./api'),import('./Admin')]);installAPI();
 const initialFlow=new URLSearchParams(location.hash.slice(1)).get('type');
 // enquanto o card se desfaz em pixels, o hub espera (o onAuthStateChange tambem chama load)
 let exitDone:Promise<void>=Promise.resolve();
 const initialPassword=initialFlow==='invite'||initialFlow==='recovery'||new URLSearchParams(location.search).get('flow')==='set-password';
 // Regra de senha: 8+ caracteres, com letra e numero, e uma maiuscula ou um caractere especial.
 const RULE='Use pelo menos 8 caracteres, com letras e números, incluindo uma letra maiúscula ou um caractere especial.';
 const strong=(p:string)=>p.length>=8&&/[a-z]/i.test(p)&&/[0-9]/.test(p)&&/[A-Z]|[^A-Za-z0-9]/.test(p);
 function App(){const[user,setUser]=useState<any>(null),[loading,setLoading]=useState(true),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[passwordMode,setPasswordMode]=useState(initialPassword),[admin,setAdmin]=useState(false),[adminView,setAdminView]=useState(false),[forced,setForced]=useState(false);
  async function load(){await exitDone;try{const {data}=await sb.auth.getSession();if(!data.session){setUser(null);return}const u=await currentUser();const mc=await mustChangePassword();setForced(mc);if(mc)setPasswordMode(true);setUser(u);setAdmin(await isAdmin());setErr('')}catch(e:any){setUser(null);setAdmin(false);setErr(e.message)}finally{setLoading(false)}}
  useEffect(()=>{load();const {data}=sb.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY')setPasswordMode(true);setTimeout(()=>void load(),0)});return()=>data.subscription.unsubscribe()},[]);
  async function login(e:any){e.preventDefault();setBusy(true);setErr('');const f=new FormData(e.target);let release=()=>{};exitDone=new Promise<void>(r=>release=r);try{const {error}=await sb.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)throw Error('E-mail ou senha inválidos.');await pixelOut();release();await load()}catch(e:any){release();setErr(e.message)}finally{setBusy(false)}}
  async function recover(e:any){e.preventDefault();setBusy(true);setErr('');setNotice('');const f=new FormData(e.target);try{const {error}=await sb.auth.resetPasswordForEmail(String(f.get('email')).trim(),{redirectTo:location.origin+'/?flow=set-password'});if(error)throw Error('Não foi possível solicitar a recuperação. Tente novamente mais tarde.');setNotice('Se o e-mail estiver cadastrado, você receberá as instruções para definir sua senha.')}catch(e:any){setErr(e.message)}finally{setBusy(false)}}
  async function password(e:any){e.preventDefault();setBusy(true);setErr('');const f=new FormData(e.target);const p=String(f.get('password'));if(!strong(p)){setErr(RULE);setBusy(false);return}if(p!==f.get('confirm')){setErr('As senhas precisam ser iguais.');setBusy(false);return}try{const {error}=await sb.auth.updateUser({password:p});if(error)throw error;setPasswordMode(false);history.replaceState({},'',location.pathname);setNotice('Senha atualizada.');await load()}catch(e:any){setErr(e.message)}finally{setBusy(false)}}
  async function logout(){await sb.auth.signOut({scope:'local'});setUser(null);setAdmin(false);setForced(false);setAdminView(false);setPasswordMode(false);setNotice('');setErr('')}
  const[recoverMode,setRecoverMode]=useState(false);
  if(loading)return <div className="auth-screen"><p>Entrando na Órbita...</p></div>;
  if(user&&!passwordMode)return <>{admin&&adminView?<Admin onClose={()=>{setAdminView(false);scrollTo(0,0)}} myId={user.id}/>:<Hub/>}<div className="account-controls">{admin&&!adminView&&<button className="admin-open" onClick={()=>{setAdminView(true);scrollTo(0,0)}}>Admin</button>}<button onClick={()=>setPasswordMode(true)}>Trocar senha</button><button onClick={logout}>Sair</button></div></>;
  return <div className="auth-screen"><ThemeToggle floating/><section className="auth-panel"><img src="/df-orbita.svg" alt="Órbita"/><p className="eyebrow">CRIAÇÃO DREAM FACTORY</p><h1>{passwordMode?'Defina sua senha.':recoverMode?'Vamos recuperar seu acesso.':'Boas ideias começam com troca.'}</h1><p>{passwordMode?(forced?'Primeiro acesso: troque a senha temporária por uma sua. '+RULE:RULE):recoverMode?'Informe o e-mail que você usa no hub.':'Entre com o e-mail e a senha liberados para você.'}</p>{err&&<div className="error" role="alert">{err}</div>}{notice&&<div className="auth-notice" role="status">{notice}</div>}{passwordMode?<form onSubmit={password}><label>Nova senha<input type="password" name="password" minLength={8} maxLength={128} required autoComplete="new-password"/></label><label>Confirme a senha<input type="password" name="confirm" minLength={8} maxLength={128} required autoComplete="new-password"/></label><button className="primary" disabled={busy}>{busy?'Salvando...':'Salvar senha'}</button></form>:<form onSubmit={recoverMode?recover:login}><label>E-mail<input name="email" type="email" required autoComplete="username"/></label>{!recoverMode&&<label>Senha<input name="password" type="password" required maxLength={128} autoComplete="current-password"/></label>}<button className="primary" disabled={busy}>{busy?'Aguarde...':recoverMode?'Enviar instruções':'Entrar'}</button></form>}<button className="auth-link" onClick={()=>{setRecoverMode(!recoverMode);setErr('');setNotice('')}}>{passwordMode?'':recoverMode?'Voltar para entrar':'Esqueci minha senha'}</button>{user&&passwordMode&&(forced?<button className="auth-link" onClick={logout}>Sair</button>:<button className="auth-link" onClick={()=>setPasswordMode(false)}>Voltar ao hub</button>)}{!user&&<small>O acesso é restrito à equipe autorizada. Para receber um convite, <a href="https://sat.dreamfactory.com.br" target="_blank" rel="noopener noreferrer">fale com o TI</a>.</small>}</section></div>
 }
 root.render(<App/>);
 }catch(e:any){root.render(<div className="auth-screen"><section className="auth-panel"><h1>Configuração necessária</h1><p>{e.message}</p><p>O TI deve preencher a URL e a chave pública do Supabase conforme o LEIA-ME.</p></section></div>)}
}
boot();
