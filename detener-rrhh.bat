@echo off
chcp 65001 >nul
echo Deteniendo procesos del Portal RRHH...
taskkill /FI "WINDOWTITLE eq RRHH - Backend API (3001)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RRHH - Frontend Web (3000)*" /T /F >nul 2>&1
echo Listo. Servicios RRHH detenidos.
ping -n 3 127.0.0.1 >nul
