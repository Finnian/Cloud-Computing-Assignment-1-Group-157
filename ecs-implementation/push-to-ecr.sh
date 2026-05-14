#!/bin/bash

# Configure these variables
AWS_REGION="us-east-1"
AWS_ACCOUNT_ID="916773822142"  # Replace with your AWS account ID
ECR_REPO_NAME_BACKEND="ecs-implementation-backend"
ECR_REPO_NAME_FRONTEND="ecs-implementation-frontend"

# Step 1: Verify AWS credentials are available (session token or permanent)
echo "Checking AWS credentials..."
if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
  echo "Error: AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY environment variables must be set"
  exit 1
fi

if [ -n "$AWS_SESSION_TOKEN" ]; then
  echo "Using AWS session token credentials"
else
  echo "Using AWS permanent credentials"
fi

# Step 2: Create ECR repositories (if they don't exist)
echo "Creating ECR repositories..."
aws ecr create-repository \
  --repository-name $ECR_REPO_NAME_BACKEND \
  --region $AWS_REGION \
  --image-scanning-configuration scanOnPush=true \
  2>/dev/null || echo "Backend repository already exists"

aws ecr create-repository \
  --repository-name $ECR_REPO_NAME_FRONTEND \
  --region $AWS_REGION \
  --image-scanning-configuration scanOnPush=true \
  2>/dev/null || echo "Frontend repository already exists"

# Step 3: Get login token and authenticate Docker (works with session tokens)
echo "Authenticating Docker with ECR..."
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

if [ $? -ne 0 ]; then
  echo "Error: Failed to authenticate with ECR. Check your AWS credentials and permissions."
  exit 1
fi

# Step 4: Build images
echo "Building images..."
docker compose build

if [ $? -ne 0 ]; then
  echo "Error: Failed to build images"
  exit 1
fi

# Step 5: Tag images
echo "Tagging images..."
ECR_BACKEND_URI="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME_BACKEND:latest"
ECR_FRONTEND_URI="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME_FRONTEND:latest"

docker tag ecs-implementation-backend:latest $ECR_BACKEND_URI
docker tag ecs-implementation-frontend:latest $ECR_FRONTEND_URI

# Step 6: Push to ECR
echo "Pushing backend image to ECR..."
docker push $ECR_BACKEND_URI

if [ $? -ne 0 ]; then
  echo "Error: Failed to push backend image"
  exit 1
fi

echo "Pushing frontend image to ECR..."
docker push $ECR_FRONTEND_URI

if [ $? -ne 0 ]; then
  echo "Error: Failed to push frontend image"
  exit 1
fi

echo ""
echo "✓ Successfully pushed images to ECR!"
echo ""
echo "Use these URIs in your ECS task definition:"
echo "Backend:  $ECR_BACKEND_URI"
echo "Frontend: $ECR_FRONTEND_URI"
