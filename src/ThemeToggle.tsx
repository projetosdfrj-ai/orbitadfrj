import {useState} from 'react';
import {Sun,Moon} from 'lucide-react';
import {currentTheme,toggleTheme} from './motion';
// Alterna claro/escuro. A escolha fica salva no navegador (theme-init.js reaplica antes da pintura).
export default function ThemeToggle({floating=false}:{floating?:boolean}){
 const[dark,setDark]=useState(()=>currentTheme()==='dark');
 const label=dark?'Ativar modo claro':'Ativar modo escuro';
 return <button type="button" className={'theme-toggle'+(floating?' floating':'')} aria-label={label} title={label} aria-pressed={dark} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setDark(toggleTheme({x:r.left+r.width/2,y:r.top+r.height/2})==='dark')}}><Sun className="sun" size={18}/><Moon className="moon" size={18}/></button>
}
