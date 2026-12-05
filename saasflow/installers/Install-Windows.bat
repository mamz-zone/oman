@echo off
setlocal
title SaaSFlow - install
echo.
echo   SaaSFlow 1.0 - free motion toolkit for After Effects
echo   ---------------------------------------------------
echo.
set "SRC=%~dp0com.saasflow.ae"
set "DEST=%APPDATA%\Adobe\CEP\extensions\com.saasflow.ae"
if not exist "%SRC%\CSXS\manifest.xml" (
  echo   [!] The folder "com.saasflow.ae" was not found next to this file.
  echo       Extract the whole ZIP first, then run this file again.
  echo.
  pause
  exit /b 1
)
echo   1/2  Allowing unsigned panels in After Effects ^(PlayerDebugMode^)...
for %%V in (9 10 11 12 13 14 15 16) do (
  reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
)
echo   2/2  Copying the panel to:
echo        "%DEST%"
if exist "%DEST%" rmdir /s /q "%DEST%"
robocopy "%SRC%" "%DEST%" /E /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo.
  echo   [!] The copy failed. Close After Effects and run this file again.
  echo.
  pause
  exit /b 1
)
echo.
echo   Done. Restart After Effects, then open:
echo        Window ^> Extensions ^> SaaSFlow
echo.
pause
