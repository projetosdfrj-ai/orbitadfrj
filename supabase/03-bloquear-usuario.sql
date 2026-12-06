-- Preserva a autoria dos cards. Substituir o email e executar pelo TI.
update public.orbita_memberships set active=false
where user_id in (select id from auth.users where lower(email)=lower('TROCAR@EMPRESA.COM'));
-- Opcionalmente revogar tambem as sessoes no Supabase Auth.
-- URLs de imagem ja assinadas continuam validas ate seu vencimento (ate 1h).
