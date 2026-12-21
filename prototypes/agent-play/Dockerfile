FROM python:3.14-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends stockfish \
    && rm -rf /var/lib/apt/lists/*
RUN python -m pip install --no-cache-dir 'pydantic-ai-slim[openai,anthropic]==2.83.0' \
    python-chess==1.999 fastapi uvicorn
COPY backend/agent_model.py backend/
COPY prototypes/agent-play/api.py prototypes/agent-play/protocol.py prototypes/agent-play/smoke.py ./
CMD ["python", "-m", "uvicorn", "api:app", "--host", "0.0.0.0", "--no-access-log"]
