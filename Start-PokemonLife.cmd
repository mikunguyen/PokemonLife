@echo off
setlocal
pushd "%~dp0"

start "PokemonLife Aspire" /D "%~dp0" cmd /k "dotnet run --project AspireApp1.AppHost\AspireApp1.AppHost.csproj"

echo Waiting for the Vite frontend on port 5173...
for /L %%i in (1,1,60) do (
    curl.exe --silent --output NUL --fail http://127.0.0.1:5173/ && goto :start_ngrok
    timeout /t 2 /nobreak >NUL
)

echo Vite did not become ready within 120 seconds. Check the Aspire window for errors.
popd
exit /b 1

:start_ngrok
echo Vite is ready. Starting ngrok tunnel...
ngrok http 5173 --domain=gravel-deviation-cuddle.ngrok-free.dev
set "result=%errorlevel%"
popd
exit /b %result%
