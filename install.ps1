# Installs the newest published Ishara on Windows, or updates it:
#   irm https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.ps1 | iex
# Works in Windows PowerShell 5.1 and later. Keep this file plain ASCII.
function Install-Ishara {
  $ErrorActionPreference = 'Stop'
  # The progress bar makes large downloads many times slower in 5.1.
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $repo = 'https://github.com/Shahreyar46/ishara'
  if (-not [Environment]::Is64BitOperatingSystem) { throw 'Ishara needs 64-bit Windows 10 or 11.' }

  # The "latest" page leads to the newest release. This needs no GitHub API.
  $reply = Invoke-WebRequest "$repo/releases/latest" -Method Head -UseBasicParsing
  $page = $reply.BaseResponse.ResponseUri
  if (-not $page) { $page = $reply.BaseResponse.RequestMessage.RequestUri }
  if ("$page" -notmatch '/releases/tag/v(\d+\.\d+\.\d+)$') {
    throw "No version has been published yet. See $repo to run it from source."
  }
  $version = $Matches[1]
  $files = "$repo/releases/download/v$version"
  $name = "Ishara-$version-win-x64-Setup.exe"
  $folder = Join-Path ([IO.Path]::GetTempPath()) ('ishara-' + [guid]::NewGuid())
  New-Item -ItemType Directory $folder | Out-Null
  try {
    $setup = Join-Path $folder $name
    $sums = Join-Path $folder 'SHA256SUMS'
    Write-Host "Downloading Ishara $version (about 180 MB)..."
    Invoke-WebRequest "$files/SHA256SUMS" -OutFile $sums -UseBasicParsing
    Invoke-WebRequest "$files/$name" -OutFile $setup -UseBasicParsing
    $line = @(Get-Content -LiteralPath $sums | Where-Object { $_ -match ('^[0-9a-f]{64} [ *]' + [regex]::Escape($name) + '$') })
    if ($line.Count -ne 1) { throw "The release has no checksum for $name. Nothing was installed." }
    $actual = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash
    if ($actual -ne $line[0].Substring(0, 64)) { throw 'The download does not match its checksum. Nothing was installed.' }

    # Voice needs Microsoft's C++ runtime. New PCs may not have it.
    $key = 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64'
    if ((Get-ItemProperty $key -ErrorAction SilentlyContinue).Installed -ne 1) {
      Write-Host 'Adding the Microsoft C++ runtime that voice needs. Windows asks for permission.'
      try {
        $runtime = Join-Path $folder 'VC_redist.x64.exe'
        Invoke-WebRequest 'https://aka.ms/vs/17/release/vc_redist.x64.exe' -OutFile $runtime -UseBasicParsing
        $sig = Get-AuthenticodeSignature -LiteralPath $runtime
        if ("$($sig.Status)" -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*') {
          throw 'It is not signed by Microsoft.'
        }
        $added = Start-Process $runtime '/install /passive /norestart' -PassThru
        $added.WaitForExit()
        if (@(0, 1638, 3010) -notcontains $added.ExitCode) { throw "It ended with code $($added.ExitCode)." }
      } catch {
        Write-Warning "The runtime was not added: $_ Typing works, voice may not."
      }
    }

    Write-Host 'Installing...'
    $how = @{}
    if (Get-Process Ishara -ErrorAction SilentlyContinue) {
      Write-Host 'Ishara is open. It closes and opens again when the update is done.'
      # Otherwise the installer asks whether to close it, and waits for a click.
      $how.ArgumentList = '--updated'
    }
    $run = Start-Process $setup @how -PassThru
    # Not -Wait: that would also wait for Ishara itself, which opens at the end.
    $run.WaitForExit()
    if ($run.ExitCode -ne 0) { throw "The installer ended with code $($run.ExitCode)." }
    Write-Host "Ishara $version is installed. Press Ctrl + Space to open it."
  } finally {
    Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue
  }
}
Install-Ishara
