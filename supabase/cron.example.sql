-- Opcional: executar manualmente, depois de criar Vault secrets no dashboard.
-- Não contém credenciais. Não executar sem configurar e rever os limites do teu plano.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
-- Vault secrets: hub_sync_url = URL HTTPS /functions/v1/scheduled-sync
-- hub_cron_secret = mesmo valor privado que CRON_SECRET na Edge Function.
select cron.schedule('vphub-valorant-15m','*/15 * * * *', $$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='hub_sync_url'),
  headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='hub_cron_secret')),
  body := '{}'::jsonb
 );
$$);
