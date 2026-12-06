// Aplica o tema salvo antes da primeira pintura, para a pagina nao piscar.
// Sem escolha salva, abre no claro (mesmo padrao do style guide de referencia).
try{var t=localStorage.getItem('orbita-tema');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;else document.documentElement.dataset.theme='light'}catch(e){document.documentElement.dataset.theme='light'}
if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('reduced-motion');
