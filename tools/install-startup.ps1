# Regista para o utilizador atual, sem administrador. Não executado automaticamente.
$ErrorActionPreference = 'Stop'
$scriptPath = Join-Path $PSScriptRoot 'start-watcher.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -File "{0}"' -f $scriptPath)
$trigger = New-ScheduledTaskTrigger -AtLogOn -User ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'VPHub KovaaKs Watcher' -Action $action -Trigger $trigger -Settings $settings -Description 'Importar resultados KovaaKs com fila offline' -Force
