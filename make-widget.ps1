# Builds widget.json (flat keys for KWGT $wg()$) from state.json, the list state copied from the artifact.
# Usage: powershell -NoProfile -File make-widget.ps1

$dir   = $PSScriptRoot
$state = [IO.File]::ReadAllText((Join-Path $dir 'state.json'), [Text.Encoding]::UTF8).TrimStart([char]0xFEFF) | ConvertFrom-Json
$items = @($state.items)
$open  = @($items | Where-Object { -not $_.d })
$done  = $items.Count - $open.Count
$budget = ($open | Where-Object { $_.p -ne $null } | Measure-Object -Property p -Sum).Sum
if (-not $budget) { $budget = 0 }
$euro = [char]0x20AC

$w = [ordered]@{
  updated     = (Get-Date -Format 'dd.MM.yyyy HH:mm')
  done        = $done
  total       = $items.Count
  open        = $open.Count
  progress    = if ($items.Count) { [math]::Round($done * 100 / $items.Count) } else { 0 }
  summary     = "$done von $($items.Count) gesammelt"
  budget      = $budget
  budget_text = "$budget $euro offen"
}
for ($i = 0; $i -lt 3; $i++) { $w["next$($i + 1)"] = if ($i -lt $open.Count) { $open[$i].n } else { '' } }

$json = $w | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $dir 'widget.json'), $json, (New-Object Text.UTF8Encoding $false))
Write-Output $json
