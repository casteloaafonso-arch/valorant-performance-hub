"""Official Supabase email/password login; never stores the password."""
import getpass
import json
import urllib.request
import kovaaks_watcher as watcher

def main():
    if not watcher.SUPABASE_URL.startswith('https://') or not watcher.SUPABASE_ANON_KEY:
        raise SystemExit('Configura SUPABASE_URL e SUPABASE_ANON_KEY. Não uses service_role.')
    email = input('Email Supabase: ').strip()
    password = getpass.getpass('Palavra-passe (não será guardada): ')
    request = urllib.request.Request(watcher.SUPABASE_URL + '/auth/v1/token?grant_type=password',
        data=json.dumps({'email': email, 'password': password}).encode(),
        headers={'apikey': watcher.SUPABASE_ANON_KEY, 'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            data = json.loads(response.read())
        watcher.ROOT.mkdir(parents=True, exist_ok=True)
        db = watcher.open_queue(watcher.ROOT / 'queue.sqlite3')
        with db:
            db.execute('insert or replace into auth values (1,?)', (json.dumps({'access_token': data['access_token'], 'refresh_token': data['refresh_token']}),))
        db.close()
        print('Sessão guardada na pasta privada do watcher. Podes fechar esta janela.')
    except Exception:
        raise SystemExit('Não foi possível iniciar sessão. Confirma o email, palavra-passe e ligação. Nenhum token foi apresentado.')

if __name__ == '__main__':
    main()
