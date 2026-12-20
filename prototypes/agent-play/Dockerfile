FROM python:3.13-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYDANTIC_AI_NO_BANNER=1
RUN apt-get update && apt-get install -y --no-install-recommends stockfish \
    && rm -rf /var/lib/apt/lists/*
RUN python -m pip install --no-cache-dir \
    'pydantic-ai-slim[openai,anthropic]==2.83.0' openai==3.74.1 \
    anthropic==2.23.0 python-chess==1.999 fastapi uvicorn
COPY chesscape/__init__.py chesscape/providers.py chesscape/
COPY prototypes/agent-play/*.py ./
RUN chmod 755 chesscape && chmod 644 *.py chesscape/*.py
USER nobody
CMD ["python", "api.py"]
