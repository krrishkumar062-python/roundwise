@echo off
setlocal
cd /d "%~dp0"
title Roundwise - Interview Coach
where py >nul 2>&1
if errorlevel 1 (
  python "launch.py"
) else (
  py -3 "launch.py"
)
if errorlevel 1 (
  echo Could not start Roundwise. Check that Python 3.9 or newer is installed.
  pause
)
endlocal
