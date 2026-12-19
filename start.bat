@echo off
title PoE2 Assistant
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 goto run_python
where py >nul 2>nul
if %errorlevel%==0 goto run_py
echo Python not found. Install Python 3 from python.org and run this file again.
pause
exit /b 1
:run_python
python helper\main.py
goto done
:run_py
py helper\main.py
:done
echo.
echo Helper stopped. Press any key to close this window.
pause >nul
