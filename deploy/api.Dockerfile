FROM python:3.13-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYDANTIC_AI_NO_BANNER=1
RUN apt-get update && apt-get install -y --no-install-recommends stockfish=15.1-4 && rm -rf /var/lib/apt/lists/*
COPY require/api.txt .
RUN pip install --no-cache-dir --no-deps -r api.txt && pip check
COPY docs/design/assets/agents.json docs/design/assets/
COPY chesscape/*.py chesscape/
RUN chmod -R a+rX /app/chesscape /app/docs
USER nobody
CMD ["python", "-m", "uvicorn", "chesscape.api:app", "--host", "0.0.0.0", "--no-access-log"]
