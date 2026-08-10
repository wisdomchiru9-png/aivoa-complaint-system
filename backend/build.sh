#!/usr/bin/env bash
set -e

echo "=== Installing Python dependencies ==="
pip install --upgrade pip
pip install -r requirements.txt

echo "=== Dependencies installed ==="
python -c "import fastapi, sqlalchemy, uvicorn; print('Imports OK')"
