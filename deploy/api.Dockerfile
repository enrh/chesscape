FROM python:3.14-slim@sha256:f184ac0582d6fbb935f7398493e0e2dc0a378afb0ee0ce9fe9cf42529e419f76
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends stockfish=17-1 && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.lock backend/
RUN python -m pip install --no-cache-dir --require-hashes -r backend/requirements.lock
COPY backend/api.py backend/protocol.py backend/agent_model.py backend/
COPY docs/design/agents.json docs/design/
CMD ["python", "-m", "uvicorn", "backend.api:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
