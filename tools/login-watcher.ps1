$ErrorActionPreference = 'Stop'
$pythonPath = (Get-Command python.exe).Source
$dataPath = Join-Path $env:LOCALAPPDATA 'VPHubWatcher'
New-Item -ItemType Directory -Force -Path $dataPath | Out-Null
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $dataPath /inheritance:r /grant:r "${identity}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível restringir as permissões.' }
$env:VPHUB_WATCHER_DATA = $dataPath
& $pythonPath (Join-Path $PSScriptRoot 'login_watcher.py')
