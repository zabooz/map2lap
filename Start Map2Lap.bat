@echo off
rem Map2Lap: starts the local generator page (http://localhost:8800) and opens it in the browser.
rem Uses the bundled Python of the release zip, else the development venv, else an installed Python.
rem An update the page downloaded (update\Map2Lap, then update\ready: src\app\updater.py) goes in here, while no Python
rem holds the files: the server ends with exit code 75 for it, and this starts it again (without a new browser tab).
rem Each folder of the new release replaces the old one; settings.json, cache, out and assets aren't in it and stay (Map2Lap
rem fetches its assets itself: src\app\assetsync.py). This file comes last, in one line with the jump back: cmd reads a
rem running batch file as it goes, the line is already read.
rem The block writes to out\update.lock while it runs. cmd opens such a file for itself alone, so a second start can't
rem enter the block and waits; Windows closes the file when this window is closed in the middle, and the next start
rem installs again.
cd /d "%~dp0"
set ARGS=
set WAITED=0
:run
if exist "update\ready" if not exist "out" mkdir "out"
if exist "update\ready" (
  echo Installing the update ...
  rem Short retries cover transient scanner locks; a persistent lock must stop the update visibly.
  for /d %%D in ("update\Map2Lap\*") do (
    robocopy "%%D" "%%~nxD" /MIR /R:5 /W:2 /NJH /NJS /NFL /NDL /NP
    if errorlevel 8 goto update_failed
  )
  for %%F in ("update\Map2Lap\*") do if /i not "%%~nxF"=="Start Map2Lap.bat" (
    copy /y "%%F" . >nul
    if errorlevel 1 goto update_failed
  )
  copy /y "update\Map2Lap\Start Map2Lap.bat" "%~nx0" >nul & if errorlevel 1 (goto update_failed) else (del "update\ready" & rmdir /s /q "update" & goto run)
) 9>>"out\update.lock"
if exist "update\ready" (
  set /a WAITED+=1
  echo Another Map2Lap window is installing the update. Waiting ...
  ping -n 2 127.0.0.1 >nul
  goto wait
)
goto start
:wait
if %WAITED% gtr 300 goto update_failed
goto run
:start
if exist "python\python.exe" (
  "python\python.exe" src\server.py %ARGS%
) else if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" src\server.py %ARGS%
) else (
  python src\server.py %ARGS%
)
if "%errorlevel%"=="75" (set "ARGS=--no-browser" & goto run)
if "%errorlevel%"=="0" exit /b
pause
exit /b
:update_failed
echo Update failed. Close other Map2Lap windows and programs using its files, then start Map2Lap again to retry.
echo The downloaded update has been kept. Map2Lap will not start until the update succeeds.
pause
exit /b 1
