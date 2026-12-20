ARG PRODUCTION_IMAGE
FROM ${PRODUCTION_IMAGE} AS scripted
COPY scripted_api.py /app/scripted_api.py
USER root
RUN chmod a+r /app/scripted_api.py
USER nobody
CMD ["python", "-B", "-m", "uvicorn", "scripted_api:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
