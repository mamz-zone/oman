@echo off
setlocal
title SFX Director
set "VERSION=@VERSION@"
set "NAME=com.mamzzone.sfxdirector.classic"
set "FROM=%~dp0%NAME%"
set "TO=%APPDATA%\Adobe\CEP\extensions\%NAME%"
set "CCX=%~dp0SFX-Director-Premiere.ccx"
set "AGENT=Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe"
set "UPI=%CommonProgramW6432%\%AGENT%"
if not exist "%UPI%" set "UPI=%CommonProgramFiles%\%AGENT%"
set "LOG=%TEMP%\sfx-director-install.txt"
set "AE=failed"
set "PR="
echo.
if not exist "%FROM%\CSXS\manifest.xml" goto extract
if exist "%CCX%" set "PR=failed"

rem Files in use cannot be replaced, and half a replaced folder would not open.
:wait
set "OPEN="
"%SystemRoot%\System32\tasklist.exe" >"%LOG%" 2>nul
"%SystemRoot%\System32\findstr.exe" /I /C:"AfterFX.exe" "%LOG%" >nul 2>nul
if not errorlevel 1 set "OPEN=After Effects  "
if not defined PR goto checked
"%SystemRoot%\System32\findstr.exe" /I /C:"Adobe Premiere Pro" "%LOG%" >nul 2>nul
if not errorlevel 1 set "OPEN=%OPEN%Premiere Pro"
:checked
if not defined OPEN goto aftereffects
echo   Please save your work and close: %OPEN%
echo   Then press any key here to go on.
pause >nul
echo.
goto wait

:aftereffects
echo   Installing for After Effects...
if not defined APPDATA goto premiere
rem An older version of this same folder is replaced whole: a file left over would break the signature.
if exist "%TO%" rmdir /s /q "%TO%"
if exist "%TO%" goto premiere
xcopy "%FROM%" "%TO%" /E /I /H /Y /Q >nul
if errorlevel 1 goto premiere
if exist "%TO%\META-INF\signatures.xml" set "AE=done"

:premiere
if not defined PR goto report
echo   Installing for Premiere Pro...
if not exist "%UPI%" goto creativecloud
rem Adobe's tool ends with 0 even when it failed, so its words and its own list are read instead.
"%UPI%" /install "%CCX%" >"%LOG%" 2>&1
"%SystemRoot%\System32\findstr.exe" /I /C:"Failed" "%LOG%" >nul 2>nul
if not errorlevel 1 goto report
"%UPI%" /list all >"%LOG%" 2>&1
"%SystemRoot%\System32\findstr.exe" /R /C:"SFX Director  *%VERSION%" "%LOG%" >nul 2>nul
if not errorlevel 1 set "PR=done"
goto report
:creativecloud
rem Without the tool, Creative Cloud opens the file itself and asks the user.
start "" "%CCX%" && set "PR=asked"

:report
echo.
if "%AE%"=="done" echo   After Effects: Done. Open it, then Window ^> Extensions ^> SFX Director
if "%AE%"=="failed" echo   After Effects: the files could not be copied. Close After Effects and try again.
if "%PR%"=="done" echo   Premiere Pro:  Done. Open it, then Window ^> UXP Plugins ^> SFX Director
if "%PR%"=="asked" echo   Premiere Pro:  please finish the installation in the Creative Cloud window.
if "%PR%"=="failed" echo   Premiere Pro:  could not be installed here. Double-click SFX-Director-Premiere.ccx in this folder.
goto end
:extract
echo   Please extract the ZIP file first:
echo   right-click it, choose "Extract All", then open Install again.
:end
echo.
pause
