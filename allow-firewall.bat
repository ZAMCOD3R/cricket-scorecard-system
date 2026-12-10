@echo off
:: Check for administrative permissions
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo.
    echo ========================================================
    echo  ERROR: Administrator privileges required!
    echo ========================================================
    echo  Please right-click this file and select:
    echo  "Run as administrator"
    echo ========================================================
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo  Configuring Windows Firewall for Cricket Scorecard
echo ========================================================
echo.

netsh advfirewall firewall delete rule name="Cricket Scorecard (3000)" >nul 2>&1
netsh advfirewall firewall delete rule name="Cricket Scorecard (3001)" >nul 2>&1

netsh advfirewall firewall add rule name="Cricket Scorecard (3000)" dir=in action=allow protocol=TCP localport=3000 profile=any
if %errorLevel% equ 0 (
    echo  [OK] Inbound rule for Port 3000 (Frontend Dev Server) created successfully.
) else (
    echo  [!] Failed to add rule for Port 3000.
)

netsh advfirewall firewall add rule name="Cricket Scorecard (3001)" dir=in action=allow protocol=TCP localport=3001 profile=any
if %errorLevel% equ 0 (
    echo  [OK] Inbound rule for Port 3001 (Backend API) created successfully.
) else (
    echo  [!] Failed to add rule for Port 3001.
)

echo.
echo ========================================================
echo  SUCCESS!
echo  Mobile devices on the same Wi-Fi can now reach:
echo  http://192.168.31.13:3000
echo ========================================================
echo.
pause
