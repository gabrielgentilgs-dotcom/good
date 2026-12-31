@echo off
title Agente de Impressao Local
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0printer-agent.ps1"
pause
