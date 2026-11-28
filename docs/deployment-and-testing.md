# Deployment & Testing Guide

## 1. Prerequisites
- Node.js 20+, npm 10+
- Terraform >= 1.5.0
- AWS CLI v2 configured with appropriate permissions
- Docker (for building the private GraphQL server container)

## 2. Local Testing (Before AWS Deployment)
Run unit tests and builds for all three application tiers:

```bash
# Frontend
cd frontend && npm ci && npm test && npm run build

# Lambda Backend
cd ../backend-lambda && npm ci && npm test && npm run build

# Private GraphQL Server
cd ../graphql-server && npm ci && npm test && npm run build
```

## 3. Provision Core Infrastructure (Terraform)
```bash
cd infrastructure
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your github_repo, alert_email, and environment

terraform init
terraform plan -out=tfplan
terraform apply tfplan
```

After `terraform apply`, initialize the PostgreSQL schema (`infrastructure/db/schema.sql`) from a bastion/SSM session inside the VPC:
```bash
psql "host=<RDS_ENDPOINT> port=5432 dbname=appdb user=appadmin sslmode=require" -f infrastructure/db/schema.sql
```

## 4. Deploy Private GraphQL Server to ECS Fargate
```bash
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <ECR_REPO_URL>
docker build -t <ECR_REPO_URL>:latest ./graphql-server
docker push <ECR_REPO_URL>:latest

aws ecs update-service \
  --cluster devops-graphql-dev-cluster \
  --service devops-graphql-dev-graphql-service \
  --force-new-deployment
```

## 5. Deploy Lambda Functions (Serverless Framework)
Terraform automatically writes VPC/Subnet/SG/Secret ARNs to AWS SSM Parameter Store, which `backend-lambda/serverless.yml` reads:
```bash
cd backend-lambda
npx serverless@3 deploy --stage dev --region us-east-1
```

## 6. Deploy React Frontend (S3 + CloudFront)
```bash
cd frontend
VITE_GRAPHQL_HTTP_URL="https://<API_GW_ID>.execute-api.us-east-1.amazonaws.com/graphql" \
VITE_GRAPHQL_WS_URL="wss://<WS_API_ID>.execute-api.us-east-1.amazonaws.com/dev" \
npm run build

aws s3 sync dist "s3://<FRONTEND_S3_BUCKET>" --delete
aws cloudfront create-invalidation --distribution-id <CLOUDFRONT_DIST_ID> --paths "/*"
```
