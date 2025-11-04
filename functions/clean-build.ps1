# Clean build script for PowerShell
Remove-Item -Path lib -Recurse -Force -ErrorAction SilentlyContinue
npm run build
Write-Host "Build completed. If using Firebase emulator, restart it now."

