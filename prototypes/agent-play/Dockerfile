FROM python:3.13-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends stockfish && rm -rf /var/lib/apt/lists/*
COPY prototypes/agent-play/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY chesscape/provider.py chesscape/
COPY prototypes/agent-play/api.py prototypes/agent-play/events.py prototypes/agent-play/smoke.py ./
ENV PYDANTIC_AI_NO_BANNER=1 PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
RUN chmod -R a+rX /app
USER nobody
