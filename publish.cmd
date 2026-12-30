@echo off
cd /d "%~dp0"
git pull --ff-only || goto :err
bun run deploy || goto :err
echo.
echo Site published to Nekoweb. Press Ctrl+F5 on the live site to see changes.
pause
exit /b 0
:err
echo.
echo Publish failed. Read the message above.
pause
exit /b 1
