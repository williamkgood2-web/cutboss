@echo off
cd /d "%~dp0"
start "" http://localhost:5179/cutboss/
node server.mjs
