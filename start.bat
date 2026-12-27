@echo off
chcp 1251 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title Аналитическая система колледжа — запуск

echo ============================================================
echo   АНАЛИТИЧЕСКАЯ СИСТЕМА КОЛЛЕДЖА
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 goto no_node
where npm >nul 2>&1
if errorlevel 1 goto no_npm

for /f "tokens=1 delims=v." %%A in ('node -v') do set NODE_MAJOR=%%A
if not defined NODE_MAJOR goto node_version_error
if %NODE_MAJOR% LSS 20 goto old_node

echo [1/6] Проверка конфигурации...
if not exist "server\.env" (
    if not exist "server\.env.example" goto missing_env_example
    copy /y "server\.env.example" "server\.env" >nul
    if errorlevel 1 goto failed
    powershell -NoProfile -Command "$p='server\.env'; $s=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N'); $c=[IO.File]::ReadAllText($p); $c=[regex]::Replace($c,'(?m)^JWT_SECRET=.*$','JWT_SECRET='+$s); [IO.File]::WriteAllText($p,$c,(New-Object System.Text.UTF8Encoding($false)))"
    if errorlevel 1 goto failed
    echo Создан server\.env. Секрет JWT сгенерирован автоматически.
    echo Сейчас откроется файл настроек. Укажите пароль и имя базы PostgreSQL.
    start "" notepad "%~dp0server\.env"
    echo Сохраните файл в Блокноте и вернитесь сюда.
    pause
)

findstr /C:"DATABASE_URL=" "server\.env" >nul
if errorlevel 1 goto env_missing_url
findstr /C:"postgresql://" "server\.env" >nul
if errorlevel 1 goto env_bad_url
findstr /C:"replace-with-a-long-random-secret" "server\.env" >nul
if not errorlevel 1 goto env_default_secret

echo [2/6] Проверка зависимостей...
if not exist "package-lock.json" goto missing_lock
if not exist "node_modules\.bin\concurrently.cmd" goto install_deps
if not exist "node_modules\.bin\vite.cmd" goto install_deps
if not exist "node_modules\.bin\tsx.cmd" goto install_deps
if not exist "node_modules\.bin\prisma.cmd" goto install_deps
goto deps_ready

:install_deps
echo Зависимости не найдены или установлены не полностью.
echo Выполняется чистая установка npm ci. Это может занять несколько минут.
call npm ci
if errorlevel 1 goto install_failed

:deps_ready
echo [3/6] Подготовка Prisma Client...
call npm run db:generate
if errorlevel 1 goto prisma_failed

echo [4/6] Проверка подключения к PostgreSQL...
echo Проверка выполняется из папки server, где расположен файл .env.
pushd "%~dp0server"
if errorlevel 1 goto database_unavailable
echo SELECT 1;|call "..\node_modules\.bin\prisma.cmd" db execute --stdin --schema=prisma\schema.prisma
set "DB_CHECK_ERROR=%ERRORLEVEL%"
popd
if not "%DB_CHECK_ERROR%"=="0" goto database_unavailable
echo Подключение к PostgreSQL успешно.

echo [5/6] Проверка структуры базы данных...
if exist ".setup-complete" goto database_ready
echo.
echo Это первый запуск из данной папки.
echo Если база новая и пустая, выберите N — структура будет создана автоматически.
echo Если база уже содержит рабочие таблицы и данные, выберите E.
echo Для существующей базы обновление схемы выполняйте только после резервной копии.
choice /C NE /N /M "Новая пустая база — N, существующая подготовленная база — E: "
if errorlevel 2 goto existing_database
call npm run db:push
if errorlevel 1 goto database_setup_failed
> ".setup-complete" echo ready
 goto database_ready

:existing_database
echo Выбрано использование существующей базы без изменения её структуры.
> ".setup-complete" echo ready

:database_ready
echo [6/6] Заполнение базы демонстрационными данными (если она пустая)...
call npm run db:seed
if errorlevel 1 goto seed_failed
echo [6/6] Запуск API и интерфейса...
echo.
echo Сайт: http://localhost:5173
echo API:   http://localhost:8000/api
echo Для остановки нажмите Ctrl+C в этом окне.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep -Seconds 5; Start-Process 'http://localhost:5173'"
call npm run dev
if errorlevel 1 goto runtime_failed
exit /b 0

:no_node
echo ОШИБКА: Node.js не найден. Установите Node.js 20 LTS или новее: https://nodejs.org/
goto stop
:no_npm
echo ОШИБКА: npm не найден. Переустановите Node.js 20 LTS или новее.
goto stop
:node_version_error
echo ОШИБКА: Не удалось определить версию Node.js.
goto stop
:old_node
echo ОШИБКА: Требуется Node.js 20 или новее. Сейчас установлена версия:
node -v
goto stop
:missing_env_example
echo ОШИБКА: Не найден server\.env.example. Проверьте целостность архива.
goto stop
:env_missing_url
echo ОШИБКА: В server\.env отсутствует DATABASE_URL.
start "" notepad "%~dp0server\.env"
goto stop
:env_bad_url
echo ОШИБКА: DATABASE_URL должна начинаться с postgresql://.
start "" notepad "%~dp0server\.env"
goto stop
:env_default_secret
echo ОШИБКА: В server\.env остался стандартный JWT_SECRET.
echo Укажите собственную длинную случайную строку и запустите программу снова.
start "" notepad "%~dp0server\.env"
goto stop
:missing_lock
echo ОШИБКА: Не найден package-lock.json. Переустановите проект из полного архива.
goto stop
:install_failed
echo ОШИБКА: npm ci не завершился успешно. Проверьте интернет и сообщения npm выше.
goto stop
:prisma_failed
echo ОШИБКА: Не удалось сгенерировать Prisma Client. Проверьте зависимости и server\.env.
goto stop
:database_unavailable
echo ОШИБКА: Проверка подключения к PostgreSQL не прошла.
echo Выше должно быть сообщение Prisma с подробной причиной ошибки.
echo Проверьте DATABASE_URL в server\.env, службу PostgreSQL, порт и наличие базы.
echo Убедитесь, что имя базы и пароль указаны без опечаток.
start "" notepad "%~dp0server\.env"
goto stop
:database_setup_failed
echo ОШИБКА: Не удалось подготовить структуру новой базы.
echo Данные не сбрасывались. Проверьте ошибку Prisma выше.
goto stop
:seed_failed
echo ОШИБКА: Не удалось заполнить демонстрационную базу данных.
goto stop
:runtime_failed
echo.
echo Приложение завершилось с ошибкой. Смотрите сообщения выше.
goto stop
:failed
echo ОШИБКА: Не удалось выполнить запуск.
:stop
echo.
pause
exit /b 1
