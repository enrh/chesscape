FROM python:3.13-slim-bookworm
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends stockfish && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir 'pydantic-ai-slim[openai,anthropic]==2.83.0' python-chess aiohttp
COPY *.py ./
