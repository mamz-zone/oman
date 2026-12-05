@echo off
setlocal
title SaaSFlow - uninstall
set "DEST=%APPDATA%\Adobe\CEP\extensions\com.saasflow.ae"
echo.
if exist "%DEST%" (
  rmdir /s /q "%DEST%"
  echo   SaaSFlow was removed. Restart After Effects.
) else (
  echo   SaaSFlow is not installed for this user.
)
echo.
echo   Layers you already animated keep working: their expressions do not need the panel.
echo.
pause
