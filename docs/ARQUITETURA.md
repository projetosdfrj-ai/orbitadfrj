# Arquitetura da versão Supabase

## Fluxo

Navegador -> frontend da empresa -> Supabase Auth / Data API / Storage.

A chave pública identifica o projeto; o token do usuário identifica a sessão. Nenhum backend administrativo nem chave com bypass RLS é usado pela aplicação. Há um servidor estático opcional para facilitar hospedagem, sem lógica de negócio privilegiada.

## Arquivos

| Arquivo/pasta | Responsabilidade |
| --- | --- |
| `web/` | Distribuição pré-compilada pronta para a hospedagem |
| `src/main.tsx` | Login, convite/recuperação, senha, logout e bloqueio de não membros |
| `src/client.ts` | Cliente Supabase e verificação de acesso |
| `src/api.ts` | Operações Supabase que atendem os fluxos da interface |
| `src/Hub.tsx` | Biblioteca e fluxos de criação/edição/exclusão |
| `src/Profile.tsx` | Perfil próprio e consulta de autores |
| `src/lib/` | Pontuação, identificação de formatos e regras compartilhadas |
| `src/styles.css` | Identidade visual; fonte local |
| `supabase/01-instalar.sql` | Esquema, grants, RLS e bucket |
| `supabase/02-liberar-usuario.sql` | Autorização individual pelo TI |
| `supabase/03-bloquear-usuario.sql` | Revogação de acesso |
| `server/index.mjs` | Servidor estático opcional com configuração por ambiente |
| `Dockerfile`, `compose.yaml` | Implantação opcional em contêiner |
| `scripts/build.mjs` | Compilação do frontend |
| `tests/` | Testes de banco e servidor |

A interface preserva rotas internas virtuais `/api/...` para organizar os fluxos, interceptadas em `src/api.ts`. As operações são executadas pelo SDK Supabase no navegador. Não são endpoints de servidor nem chamadas ao produto anterior.

## Permissões

- Membership ativa, criada pelo TI, permite ler o conteúdo da equipe.
- Perfis: leitura da equipe, edição somente do próprio usuário.
- Cards: leitura da equipe, inserção em nome próprio, edição/exclusão somente do autor.
- Comentários: membros podem publicar em qualquer card, em seu próprio nome.
- Reações: cada usuário altera apenas a própria reação; notas de 0 a 5.
- Salvamentos individuais são privados. Uma função protegida retorna o agregado de contagens.
- Authorship e data de criação do card são imutáveis por trigger.
- Imagens: leitura assinada para membros; gravação/exclusão somente do prefixo do próprio usuário.
- A aplicação não concede um papel de moderador com edição de conteúdos de terceiros. O TI gerencia acesso no Dashboard.

## Dados e manutenção

O bucket privado é `orbita-images`, com limite de 8 MiB e tipos JPEG, PNG, WebP e GIF. URLs assinadas duram uma hora. Manter o domínio autorizado e recarregar o hub após expiração de imagens. Imagens recebidas do cliente passam por identificação básica de assinatura; não há antivírus de conteúdo.

Configurar backups de banco e bucket, restauração de teste, alertas e atualização periódica das dependências. Contas de usuários com autoria devem preferencialmente ser desativadas, preservando sua identidade.

A listagem carrega páginas de 500 registros até concluir o acervo e filtra no navegador. Para grandes volumes, adaptar busca/paginação server-side. Não há notificações push ou atualização simultânea em tempo real entre todos os navegadores. Alterações são vistas ao recarregar ou interagir.

Mutações de banco e Storage são recursos distintos: um problema de rede pode deixar objetos órfãos. Revisar limpeza periódica. Comentários/reactions são ligados por chave estrangeira com cascata a cards.

Fontes Brown e Outfit foram fornecidas pelo solicitante e estão incluídas; a empresa deve manter a licença de uso web correspondente. Bibliotecas open source têm avisos de licença em `THIRD-PARTY-NOTICES.txt` e no bundle.
