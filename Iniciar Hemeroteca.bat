@echo off
chcp 65001 >nul
title La Hemeroteca Blaugrana
cd /d "%~dp0"

rem Busca Python: primero el incluido, luego el del sistema.
set "PYEXE="
if exist "%USERPROFILE%\python311\python.exe" set "PYEXE=%USERPROFILE%\python311\python.exe"
if not defined PYEXE (
  where python >nul 2>nul && set "PYEXE=python"
)
if not defined PYEXE (
  where py >nul 2>nul && set "PYEXE=py"
)

if not defined PYEXE (
  echo No se ha encontrado Python en este equipo.
  echo Puedes abrir la web directamente con doble clic en "index.html".
  pause
  exit /b 1
)

echo Iniciando La Hemeroteca Blaugrana...
"%PYEXE%" "%~dp0server.py"
pause
