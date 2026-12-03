@echo off
rem One-click demo launcher: starts the agent server and opens the interface.
cd /d "%~dp0"
if not exist web\dist\index.html (
    echo Building the web interface...
    pushd web
    call npm install
    call npm run build
    popd
)
rem Open the browser a few seconds later, once the server is up.
start "" /b cmd /c "timeout /t 5 >nul & start http://localhost:8000"
python server.py
