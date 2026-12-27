@echo off
chcp 1251 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title Сборка production-версии

where node >nul 2>&1 || (echo Не найден Node.js 20+. Установите его с https://nodejs.org/ & goto failed)
where npm >nul 2>&1 || (echo Не найден npm. Переустановите Node.js. & goto failed)
for /f "tokens=1 delims=v." %%A in ('node -v') do set NODE_MAJOR=%%A
if not defined NODE_MAJOR goto failed
if %NODE_MAJOR% LSS 20 (echo Требуется Node.js 20 или новее. & goto failed)
if not exist "server\.env" (echo Не найден server\.env. Сначала выполните первичную настройку через start.bat. & goto failed)
if not exist "package-lock.json" (echo Не найден package-lock.json. & goto failed)

if not exist "node_modules\.bin\prisma.cmd" (
    echo Установка зависимостей...
    call npm ci
    if errorlevel 1 goto failed
)

echo Генерация Prisma Client...
call npm run db:generate
if errorlevel 1 goto failed

echo Сборка клиентской и серверной частей...
call npm run build
if errorlevel 1 goto failed

echo.
echo Production-сборка готова.
echo Для запуска используйте start-production.bat.
pause
exit /b 0

:failed
echo.
echo Сборка не завершена. Исправьте указанную ошибку и повторите запуск.
pause
exit /b 1
