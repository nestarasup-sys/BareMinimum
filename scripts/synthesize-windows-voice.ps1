param(
  [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$Text,
  [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$VoiceName,
  [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$OutputPath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo } | Where-Object { $_.Name -eq $VoiceName -and $_.Culture.Name -eq 'pt-BR' } | Select-Object -First 1
  if (-not $voice) { throw "Installed pt-BR voice not found: $VoiceName" }
  $parent = Split-Path -Parent ([IO.Path]::GetFullPath($OutputPath))
  [IO.Directory]::CreateDirectory($parent) | Out-Null
  $synth.SelectVoice($voice.Name)
  $synth.SetOutputToWaveFile([IO.Path]::GetFullPath($OutputPath))
  $synth.Speak($Text)
  Write-Output ("Generated local Windows TTS WAV; voice={0}; culture={1}; path={2}" -f $voice.Name,$voice.Culture.Name,[IO.Path]::GetFullPath($OutputPath))
} finally {
  $synth.Dispose()
}
