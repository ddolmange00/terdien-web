param([string]$Log, [string]$Match, [double]$LimitGB = 2.5, [double]$FloorGB = 3.0)
# Shared-PC guard for film renders (plan/screens.md D-23). ASCII only: Windows PowerShell 5.1 reads BOM-less files as ANSI.
# Samples only blender.exe processes whose command line contains $Match, appends GB to $Log every 2 s,
# and stops only those processes above $LimitGB, or when the PC's free memory drops below $FloorGB.
# Other Blender instances and sessions are never touched.
while ($true) {
  $ps = Get-CimInstance Win32_Process -Filter "Name='blender.exe'" | Where-Object { $_.CommandLine -like "*$Match*" }
  if ($ps) {
    $gb = [math]::Round((($ps | ForEach-Object { (Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue).WorkingSet64 }) | Measure-Object -Sum).Sum / 1GB, 2)
    Add-Content -Path $Log -Value $gb
    $free = [math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB, 2)
    if ($gb -gt $LimitGB) { "over $LimitGB GB ($gb) - stopping render"; $ps | ForEach-Object { Stop-Process -Id $_.ProcessId -Force } }
    elseif ($free -lt $FloorGB) { "PC free $free GB < $FloorGB GB - stopping render"; $ps | ForEach-Object { Stop-Process -Id $_.ProcessId -Force } }
  }
  Start-Sleep -Seconds 2
}
