@echo off
setlocal
title SFX Director
set "NAME=com.mamzzone.sfxdirector.classic"
set "FROM=%~dp0%NAME%"
set "TO=%APPDATA%\Adobe\CEP\extensions\%NAME%"
echo.
if not exist "%FROM%\CSXS\manifest.xml" goto extract
if not defined APPDATA goto failed
echo   Installing SFX Director for After Effects...
rem An older version of this same folder is replaced whole: a file left over would break the signature.
if exist "%TO%" rmdir /s /q "%TO%"
if exist "%TO%" goto failed
xcopy "%FROM%" "%TO%" /E /I /H /Y /Q >nul
if errorlevel 1 goto failed
if not exist "%TO%\META-INF\signatures.xml" goto failed
echo.
echo   Done. Restart After Effects, then open:
echo   Window ^> Extensions ^> SFX Director
goto end
:extract
echo   Please extract the ZIP file first:
echo   right-click it, choose "Extract All", then open Install again.
goto end
:failed
echo.
echo   The files could not be copied. Close After Effects and try again.
:end
echo.
pause
