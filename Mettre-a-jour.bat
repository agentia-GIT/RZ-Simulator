@echo off
rem Mise a jour des fichiers locaux depuis GitHub (depot prive pris en charge avec un jeton).
rem Le bloc entre parentheses est lu en entier avant l'execution : le script peut donc se remplacer lui-meme.
(
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\update.ps1" %*
  echo.
  pause
  exit /b
)
