# Optional native stage render. Only the developer tool uses these libraries.
# Use the prebuilt ANGLE libraries delivered by the pinned npm package.
# The fallback compiler is local to work/toolchain and needs no system setup.
[CmdletBinding()]
param([string]$Compiler='')
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$source=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules/node-gles-webgl2')).Path
$api=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules/node-api-headers')).Path
$work=Join-Path $root 'work/native'
$bin=Join-Path $source 'build/Release'
$angle=(& node (Join-Path $source 'scripts/resolve-angle-path.js')).Trim()
if(!$Compiler){$Compiler=Join-Path $root 'work/toolchain/ziglang/zig.exe'}
if(!(Test-Path -LiteralPath $Compiler)){throw 'Zig compiler missing. See tools/stage-renderer/README.md.'}
New-Item -Path $work,$bin -ItemType Directory -Force | Out-Null
$env:ZIG_GLOBAL_CACHE_DIR=Join-Path $work 'global-cache'
$env:ZIG_LOCAL_CACHE_DIR=Join-Path $work 'local-cache'
Push-Location -LiteralPath $work
try{
  $symbols=foreach($name in 'node_api','js_native_api'){
    Get-Content -LiteralPath (Join-Path $api "def/$name.def") | Select-Object -Skip 2
  }
  @('LIBRARY node.exe','EXPORTS')+($symbols|Sort-Object -Unique)|Set-Content -Encoding ascii -Path 'node.def'
  & $Compiler dlltool -d node.def -m i386:x86-64 -l node.lib
  if($LASTEXITCODE){throw 'Import library failed'}
  $files='binding','egl_context_wrapper','webgl_extensions','webgl_rendering_context','webgl_sync' | ForEach-Object {Join-Path $source "binding/$_.cc"}
  $target=Join-Path $bin 'nodejs_gl_binding.node'
  $argsCC=@('c++','-target','x86_64-windows-gnu','-std=c++17','-O2','-DNDEBUG','-DNOMINMAX','-shared','-I',"$api/include",'-I',"$source/deps",'-I',"$source/deps/angle/include")
  & $Compiler @argsCC @files "$angle/libGLESv2.lib" "$angle/libEGL.lib" node.lib -o $target
  if($LASTEXITCODE){throw 'Native ANGLE binding build failed'}
  foreach($library in 'libEGL.dll','libGLESv2.dll','d3dcompiler_47.dll','vulkan-1.dll','vk_swiftshader.dll','vk_swiftshader_icd.json'){
    $item=Join-Path $angle $library
    if(Test-Path -LiteralPath $item){Copy-Item -LiteralPath $item -Destination $bin}
  }
  Write-Output "Built $target"
}finally{Pop-Location}
