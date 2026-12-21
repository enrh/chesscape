FROM python:3.13-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYDANTIC_AI_NO_BANNER=1
RUN apt-get update && apt-get install -y --no-install-recommends stockfish && rm -rf /var/lib/apt/lists/*
COPY require/install.txt .
RUN pip install --no-cache-dir -r install.txt 'pydantic-ai-slim==2.83.0' fastapi uvicorn
COPY chesscape/*.py chesscape/
COPY prototypes/agent-play/*.py ./
CMD ["python", "-m", "uvicorn", "api:app", "--host", "0.0.0.0", "--no-access-log"]
