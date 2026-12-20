KOVAAK'S WATCHER — WINDOWS

1. Instala Python 3.12+ e confirma `python --version`.
2. Configura o Supabase (schema.sql, depois a migração), cria uma conta e confirma o email.
3. Define variáveis DE UTILIZADOR, por exemplo no PowerShell (substitui os placeholders):

   [Environment]::SetEnvironmentVariable('SUPABASE_URL','https://TEU_PROJETO.supabase.co','User')
   [Environment]::SetEnvironmentVariable('SUPABASE_ANON_KEY','CHAVE_PUBLICA','User')
   [Environment]::SetEnvironmentVariable('KOVAAKS_STATS_DIR','D:\SteamLibrary\steamapps\common\FPSAimTrainer\FPSAimTrainer\stats','User')

   Fecha e abre o PowerShell para carregar as variáveis. A anon key é pública. Nunca uses service_role.
   SUPABASE_USER_ID é opcional; se definido, o watcher exige que corresponda ao utilizador autenticado.

4. Na pasta do projeto:
   powershell -NoProfile -File tools/login-watcher.ps1

   Introduz o email e a palavra-passe Supabase. A palavra-passe não é guardada nem mostrada.
   Os tokens são guardados no SQLite em %LOCALAPPDATA%\VPHubWatcher, com ACL apenas para o utilizador atual e SYSTEM.
   Este script usa o endpoint oficial Auth do TEU Supabase, nunca credenciais Riot/Steam.

5. Iniciar manualmente:
   powershell -NoProfile -File tools/start-watcher.ps1

   Aguarda pelo menos dois ciclos (15 segundos por ciclo) após um ficheiro novo, para confirmar que está estável.
   Os CSV são lidos como hora local Europe/Lisbon; configura a máquina de treino nesse fuso.
   A fila guarda o conteúdo, por isso uma tentativa offline sobrevive mesmo que o CSV deixe de existir.
   Logs rotativos: %LOCALAPPDATA%\VPHubWatcher\watcher.log.

6. Arranque automático, opcional e não instalado por esta entrega:
   powershell -NoProfile -File tools/install-startup.ps1

   A tarefa `VPHub KovaaKs Watcher` inicia no login do utilizador e não necessita de privilégios de administrador.
   Verifica a tarefa no Agendador e inicia-a uma vez para confirmar o caminho.
   Se a política de execução bloquear scripts, usa um procedimento aprovado para os assinar/desbloquear; não desatives proteções globalmente.

7. Na aplicação, inicia sessão no MESMO Supabase. Os resultados são recolhidos a cada cinco minutos.
   Também podes usar Definições → Supabase & Backup → Restaurar cloud / receber watcher e praccs.

O watcher renova a sua própria sessão. Não copies um refresh token da aplicação para o watcher: usa o login separado para evitar conflitos de rotação de tokens.
Se revogares a sessão, repete o passo 4. Para parar, termina a tarefa; a fila fica preservada.
Uma instalação antiga com .uploaded_runs.json é reconhecida na primeira leitura dos CSV.

Testes locais: python -m unittest discover -s tools -p 'test_*.py'
O watcher não foi executado contra uma pasta real de treino nem um Supabase real nesta entrega.
