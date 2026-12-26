@echo off
ngrok http 5173 --domain=gravel-deviation-cuddle.ngrok-free.dev
exit /b %errorlevel%
