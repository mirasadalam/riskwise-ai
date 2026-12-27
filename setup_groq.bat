@echo off
setlocal
cd /d "%~dp0" || goto failed
if not exist ".venv\Scripts\python.exe" python -m venv .venv
if not exist ".venv\Scripts\python.exe" goto failed
echo Checking RiskWise dependencies...
".venv\Scripts\python.exe" -c "import engine, dotenv, reportlab" 2>nul
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" setup_groq.py
if errorlevel 1 goto failed
call "%~dp0start.bat"
exit /b %errorlevel%

:failed
echo Setup stopped. Review the message above. Do not share your API key.
pause
exit /b 1
