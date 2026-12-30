@echo off
rem Publishes new commits to Nekoweb from this PC.
rem Use it as a scheduled task when GitHub Actions is stuck.
rem It only deploys when main has a new commit since the last deploy.
cd /d "%~dp0"
call :run >> autopublish.log 2>&1
exit /b %errorlevel%

:run
git pull --ff-only -q || exit /b 1
for /f %%i in ('git rev-parse HEAD') do set "HEAD=%%i"
set "LAST="
if exist ".last-deploy" set /p LAST=<.last-deploy
if "%HEAD%"=="%LAST%" exit /b 0
bun run deploy || exit /b 1
> .last-deploy echo %HEAD%
echo %date% %time% deployed %HEAD%
exit /b 0
