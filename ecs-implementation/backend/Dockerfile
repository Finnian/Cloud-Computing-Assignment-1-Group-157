FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 5000

# ECS task role credentials are injected via environment variables
# AWS SDK will automatically use AWS_CONTAINER_CREDENTIALS_RELATIVE_URI if available
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "app:app"]
