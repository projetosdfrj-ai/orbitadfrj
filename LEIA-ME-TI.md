# Órbita | Versão independente para Supabase

Entrega: 03/12/2026. Aplicação completa, interface pré-compilada e código-fonte.

## O que esta versão usa

- Frontend React compilado em arquivos estáticos, com logo e fontes locais.
- Supabase Auth: login por e-mail/senha, convites, definição e recuperação de senha.
- Supabase PostgreSQL: perfis, contribuições, comentários, estrelas, curtidas, salvamentos e colaboração.
- Supabase Storage: imagens e fotos em bucket privado.
- Hospedagem do frontend escolhida pela empresa; servidor Node e Docker opcionais incluídos.

Esta versão não usa conta, login, API, hospedagem ou links operacionais do GPT. Não precisa de chave de IA nem de assinatura individual de IA. Os prompts são textos que a equipe compartilha, não chamadas a geradores.

O pacote inclui todos os arquivos da aplicação e do banco. **Os valores de URL, chave pública e domínio precisam ser preenchidos pelo TI com o projeto Supabase da empresa.** Conta de hospedagem, projeto Supabase, DNS, HTTPS e envio de e-mails são infraestrutura da empresa, não arquivos que possam ser fornecidos dentro do ZIP. Nada foi provisionado, alterado ou contratado no Supabase durante esta entrega.

## Instalação em ordem

### 1. Preparar Supabase

Use um projeto novo ou um ambiente de homologação. Faça backup antes de operar um projeto existente. O instalador usa nomes prefixados `orbita_`, mas não deve ser executado mais de uma vez.

No SQL Editor do Supabase, executar `supabase/01-instalar.sql` completo. Ele cria tabelas, índices, políticas de Row Level Security, funções e o bucket privado `orbita-images`. O script é transacional: se houver conflito/erro, investigar a causa antes de repetir. Nenhum script apaga tabelas existentes.

Mantenha `public` exposto à Data API e `orbita_private` NÃO exposto. Grants e RLS são definidos pelo instalador. Nunca desabilitar RLS para resolver erros.

Em Authentication:

1. Habilitar o provedor de e-mail/senha.
2. Desabilitar cadastro público (Allow new users to sign up). O hub não tem cadastro aberto.
3. Configurar Site URL com o endereço HTTPS final do hub.
4. Adicionar às Redirect URLs o endereço final e `https://SEU-DOMINIO/?flow=set-password`.
5. Configurar remetente/SMTP corporativo para os convites e recuperação de senha; testar a entrega dos e-mails.
6. Definir política de senha de pelo menos 12 caracteres; a interface também exige esse mínimo para definição de senha.

Em Settings > API Keys, copiar URL do projeto e chave **publishable** (`sb_publishable_...`). A aplicação também aceita a chave legada `anon` se necessário. **Nunca usar service_role, sb_secret, senha do banco ou JWT secret no config.js.** O navegador recebe apenas a chave pública e usa a sessão autenticada; as permissões são aplicadas pelo PostgreSQL.

### 2. Liberar o primeiro usuário e a equipe

O TI é o administrador de acesso, pelo Dashboard Supabase:

1. Em Authentication > Users, convidar a pessoa pelo e-mail corporativo. Configurar o convite para retornar à URL do hub.
2. Em `supabase/02-liberar-usuario.sql`, trocar `TROCAR@EMPRESA.COM` pelo e-mail aprovado e executar.
3. A pessoa abre o convite, define sua senha e entra no hub. O perfil visual é criado por ela no primeiro acesso.
4. Repetir para os demais usuários. Uma conta Auth sozinha não concede acesso ao acervo sem membership ativa.

Alternativa: criar a conta com senha temporária no Dashboard e autorizar via SQL. A pessoa usa “Trocar senha” após entrar. Não enviar senhas em planilhas ou incluir credenciais no ZIP.

Para desligar alguém, usar `supabase/03-bloquear-usuario.sql`, com o e-mail correto. Isso preserva os cards e bloqueia novos acessos aos dados pelas políticas. Revogar sessões também no Auth conforme política corporativa. URLs de imagem já assinadas expiram em até uma hora.

### 3. Configurar e hospedar o frontend

Escolher UMA das opções:

**A. Hospedagem estática, sem Node em produção**

Editar `web/config.js` preenchendo `supabaseUrl` e `supabasePublishableKey`. Publicar TODO o conteúdo da pasta `web/` na raiz do domínio com HTTPS. Não é necessário instalar npm nem recompilar. A estrutura deve manter `/assets/`, `/fonts/`, `/df-orbita.svg`, `/orbita-symbol.svg` e `/config.js`. Garantir acesso à página `/` com query string e fragmento preservados nos retornos do Auth. Não hospedar em subpasta nesta versão.

**B. Servidor Node 24, sem instalar pacotes em produção**

Copiar `.env.example` para `.env` e preencher os valores do Supabase. Na raiz da entrega:

```sh
node server/index.mjs
```

O servidor atende na porta 3000, serve os arquivos de `web/` e fornece a configuração pública a partir do `.env`. Esse modo não precisa de `npm install`: usa somente módulos nativos do Node. Configure HTTPS no proxy corporativo. `/healthz` permite monitorar o processo.

**C. Docker**

Preencher `.env` conforme a opção B e executar:

```sh
docker compose up -d --build
```

O contêiner atende somente em `127.0.0.1:3000` do host pelo compose. Expor por proxy HTTPS aprovado; há um exemplo em `docs/nginx.conf.example`. O Dockerfile já copia a interface compilada, não instala npm e roda como usuário sem privilégios. Baixar a imagem base exige acesso ao registro Docker.

### 4. Validar antes de liberar

Execute `supabase/04-verificar.sql` no projeto e os passos de `docs/HOMOLOGACAO.md` com duas pessoas. O pacote é funcional, mas deve ser homologado contra o projeto, SMTP, domínio e configuração reais da empresa.

## Desenvolvimento e atualização

Node 24 e npm. Os pacotes e versões estão travados em `package-lock.json`. Para editar o código ou repetir os testes:

```sh
npm ci
npm test
npm run build
```

`npm ci` baixa as dependências do registro npm. O comando `npm run build` gera novamente `web/assets`. Para configurar a publicação estática de forma interativa, usar `npm run configure`. O resultado gravado é apenas a configuração pública do frontend.

As dependências de compilação não precisam acompanhar o deploy: a entrega inclui os arquivos já compilados. Não publicar `.env`, `node_modules`, testes ou documentos internos como conteúdo do site.

## Recursos incluídos

Ideias, prompts, referências, dicas/tutoriais, pedidos de ajuda; tags/projetos; status de disponibilidade; imagem no card; perfis; comentários; estrelas 0–5; curtidas; coração para salvar; colaboração; destaque automático por média das notas × 2 + salvamentos × 3 + comentários. Edição/exclusão só pelo autor com RLS, além da interface. A edição preserva as interações; a exclusão remove os vínculos em cascata. O bucket é privado e cada usuário grava/exclui apenas seu prefixo.

Não há cards fictícios iniciais. A biblioteca começa vazia para receber contribuições reais. O destaque aparece quando houver contribuição com pontuação positiva.

## Dados e arquivos existentes

A entrega instala uma base nova. Conteúdos e uploads do ambiente anterior não estão incluídos. Migrar esse acervo é uma operação separada, que exige exportação e mapeamento das identidades antigas para os usuários Supabase. A aplicação entregue já funciona com dados novos sem depender dessa migração.

## Verificações desta entrega

- Compilação local da interface concluída.
- 15 testes automáticos passaram: SQL executado em PostgreSQL embarcado PGlite com as funções Auth/Storage simuladas para testar RLS, e testes do servidor estático.
- Verificadas regras de leitura, escrita, autoria, imutabilidade do autor, notas, salvamentos, colaboração, cascata e revogação.
- Não foi criado nem usado projeto Supabase real do TI. E-mails, callbacks e upload pela API real devem ser homologados no projeto da empresa.
- Dockerfile e proxy fornecidos; não executados em Docker neste ambiente.

Ver `docs/ARQUITETURA.md`, `docs/HOMOLOGACAO.md`, `TESTES.txt` e `SHA256SUMS.txt`.
