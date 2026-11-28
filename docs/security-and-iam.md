# Security, IAM Policies & Database Best Practices

## 1. Network Isolation (VPC)
- **Private Subnets**: RDS PostgreSQL, ECS Fargate tasks, the Internal ALB, and VPC-attached Lambda functions all reside in private subnets with no public IP addresses.
- **Security Group Chaining**:
  - `rds-sg` allows inbound TCP `5432` **only** from `lambda-sg` and `ecs-tasks-sg`.
  - `ecs-tasks-sg` allows inbound TCP `4000` **only** from `internal-alb-sg`.
  - `internal-alb-sg` allows inbound TCP `80` **only** from `lambda-sg`.
- **Frontend Access Control**: The S3 bucket blocks all public access (`block_public_acls = true`, `restrict_public_buckets = true`) and is accessible exclusively via CloudFront **Origin Access Control (OAC)** over SigV4.

## 2. IAM Least-Privilege Roles
- **ECS Task Execution Role (`ecs-exec-role`)**: Granted `AmazonECSTaskExecutionRolePolicy` plus `secretsmanager:GetSecretValue` scoped strictly to the `app-secrets` ARN.
- **ECS Task Role (`ecs-task-role`)**: Scoped to `secretsmanager:GetSecretValue` for runtime DB credential retrieval.
- **Lambda Execution Role (`serverless.yml`)**: Scoped to `secretsmanager:GetSecretValue` (single secret ARN), `execute-api:ManageConnections` (WebSocket API ARN), and VPC ENI management.
- **GitHub Actions OIDC Role (`github-deploy-role`)**: Uses short-lived OIDC tokens (`sts:AssumeRoleWithWebIdentity`) restricted to the configured `github_repo`—zero static AWS access keys stored in GitHub Secrets.

## 3. Secrets & Environment Variables Management
- Database host, port, username, randomly generated 24-char password, and `internalApiKey` are stored in **AWS Secrets Manager** (`<project>-<env>/app-secrets`).
- Neither Lambda nor ECS Fargate stores plaintext DB passwords in task definitions or environment variables; both fetch and cache credentials in memory via `@aws-sdk/client-secrets-manager`.

## 4. RDS Security Best Practices
- `publicly_accessible = false`
- `storage_encrypted = true` (KMS encryption at rest)
- SSL/TLS enforced on client connections (`ssl: { rejectUnauthorized: false }` in production; can be tightened with the RDS CA bundle)
- Automated backups (`backup_retention_period = 7`) and `deletion_protection = true` for `prod`
- Multi-AZ enabled for `prod` (`multi_az = var.environment == "prod"`)
