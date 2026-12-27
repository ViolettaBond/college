@echo off
chcp 1251 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title Аналитическая система колледжа — production

where node >nul 2>&1 || (echo Не найден Node.js 20+. & goto failed)
for /f "tokens=1 delims=v." %%A in ('node -v') do set NODE_MAJOR=%%A
if not defined NODE_MAJOR goto failed
if %NODE_MAJOR% LSS 20 (echo Требуется Node.js 20 или новее. & goto failed)
if not exist "server\.env" (echo Не найден server\.env. & goto failed)
if not exist "client\dist\index.html" (echo Не найдена production-сборка интерфейса. Сначала запустите build-production.bat. & goto failed)
if not exist "server\dist\index.js" (echo Не найдена production-сборка API. Сначала запустите build-production.bat. & goto failed)
if not exist "node_modules\.bin\prisma.cmd" (echo Не найдены зависимости. Сначала запустите build-production.bat. & goto failed)

echo Проверка подключения к PostgreSQL...
echo SELECT 1;|call node_modules\.bin\prisma.cmd db execute --stdin --schema=server\prisma\schema.prisma >nul 2>&1
if errorlevel 1 (echo Не удалось подключиться к PostgreSQL. Проверьте server\.env и службу PostgreSQL. & goto failed)

set NODE_ENV=production
echo.
echo Production-сервер запускается. Адрес: http://localhost:8000
echo Для остановки нажмите Ctrl+C.
start "" /min powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:8000'"
call npm run start:production
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo Production-запуск не выполнен. Проверьте сообщения выше.
pause
exit /b 1
