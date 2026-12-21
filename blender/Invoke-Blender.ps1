[CmdletBinding(DefaultParameterSetName='Script')]
param(
    [Parameter(Mandatory, ParameterSetName='Script', Position=0)][string]$Script,
    [Parameter(Mandatory, ParameterSetName='Version')][switch]$Version
)
$ErrorActionPreference = 'Stop'
$image = 'localhost/blender-engine:gltf'
$options = @('run','--rm','--pull=never','--network=none')
if ($Version) {
    & podman @options $image --version
} else {
    $scriptDir = Join-Path $PSScriptRoot 'scripts'
    if ([IO.Path]::GetFileName($Script) -ne $Script -or [IO.Path]::GetExtension($Script) -ne '.py') {
        throw 'Supply the filename of a Python script in blender/scripts.'
    }
    if (!(Test-Path -LiteralPath (Join-Path $scriptDir $Script) -PathType Leaf)) { throw "Missing script: $Script" }
    foreach ($dir in 'source','output') {
        [void][IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot $dir))
    }
    & podman @options --volume "${PSScriptRoot}:/workspace" $image --background --factory-startup --python-exit-code 1 --python "/workspace/scripts/$Script"
}
if ($LASTEXITCODE -ne 0) { throw "Podman or Blender failed with exit code $LASTEXITCODE." }
