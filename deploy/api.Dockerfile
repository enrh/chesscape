FROM python:3.13-slim-bookworm AS production
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYDANTIC_AI_NO_BANNER=1
RUN apt-get update && apt-get install -y --no-install-recommends stockfish=15.1-4 && rm -rf /var/lib/apt/lists/*
COPY require/install.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
COPY chesscape/ chesscape/
COPY docs/design/assets/agents/profiles.json docs/design/assets/agents/profiles.json
RUN chmod -R a+rX /app
USER nobody
CMD ["python", "-B", "-m", "chesscape.api"]
