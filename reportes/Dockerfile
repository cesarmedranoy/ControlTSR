# Servicio de reportes ControlTSR (RF-08) — Pillow + python-pptx
# y lectura de hojas de conformidad con IA (HU-16..18).
FROM python:3.11-slim

# Fuente para que Pillow pueda escribir texto sobre las fotos.
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY servicio_reportes.py lotes.py logo_tsr.png ./
COPY conformidades/ ./conformidades/

ENV CONFORMIDADES_DIR=/app/datos_conformidades
EXPOSE 8000
CMD ["uvicorn", "servicio_reportes:app", "--host", "0.0.0.0", "--port", "8000"]
