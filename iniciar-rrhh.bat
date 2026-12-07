@echo off
chcp 65001 >nul
setlocal

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

REM Asegurar NVM y Node.js 24.15.0 en el PATH de esta sesión
if exist "%LOCALAPPDATA%\nvm" set "NVM_HOME=%LOCALAPPDATA%\nvm"
if exist "%LOCALAPPDATA%\nodejs" set "NVM_SYMLINK=%LOCALAPPDATA%\nodejs"
set "PATH=%LOCALAPPDATA%\nvm;%LOCALAPPDATA%\nodejs;%PATH%"

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encontró Node.js en el sistema.
    echo Verifique que NVM y Node 24.15.0 estén instalados.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
echo ==================================================
echo   Iniciando Portal RRHH - Evaluador de CV (PDF)
echo   Node.js activo: %NODE_VER%
echo ==================================================
echo.

REM Compilar backend si aún no existe dist\server.js
if not exist "%ROOT_DIR%\backend\dist\server.js" (
    echo Compilando backend TypeScript...
    pushd "%ROOT_DIR%\backend"
    call npm.cmd run build
    if errorlevel 1 (
        echo [ERROR] Falló la compilación del backend.
        popd
        pause
        exit /b 1
    )
    popd
)

echo [1/3] Iniciando Backend API JSON en http://localhost:3001 ...
start "RRHH - Backend API (3001)" /D "%ROOT_DIR%\backend" cmd /k "set PATH=%LOCALAPPDATA%\nvm;%LOCALAPPDATA%\nodejs;%PATH% && node dist/server.js"

echo [2/3] Iniciando Frontend Web en http://localhost:3000 ...
start "RRHH - Frontend Web (3000)" /D "%ROOT_DIR%\frontend" cmd /k "set PATH=%LOCALAPPDATA%\nvm;%LOCALAPPDATA%\nodejs;%PATH% && node server.js"

echo [3/3] Esperando a que los servicios estén listos...
powershell -NoProfile -Command "for ($i=0; $i -lt 20; $i++) { try { $r1 = Invoke-WebRequest -Uri 'http://localhost:3001/api/health' -UseBasicParsing -TimeoutSec 1; $r2 = Invoke-WebRequest -Uri 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 1; if ($r1.StatusCode -eq 200 -and $r2.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 0"

echo Abriendo navegador en http://localhost:3000 ...
start "" "http://localhost:3000"

echo.
echo Aplicacion iniciada. Para detenerla, cierre las dos ventanas
echo ("RRHH - Backend API" y "RRHH - Frontend Web") o ejecute detener-rrhh.bat.
ping -n 4 127.0.0.1 >nul
endlocal
