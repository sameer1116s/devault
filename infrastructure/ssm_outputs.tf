resource "aws_ssm_parameter" "lambda_sg_id" {
  name  = "/devops-assessment/${var.environment}/lambda-sg-id"
  type  = "String"
  value = aws_security_group.lambda.id
}

resource "aws_ssm_parameter" "private_subnet_1" {
  name  = "/devops-assessment/${var.environment}/private-subnet-1"
  type  = "String"
  value = aws_subnet.private[0].id
}

resource "aws_ssm_parameter" "private_subnet_2" {
  name  = "/devops-assessment/${var.environment}/private-subnet-2"
  type  = "String"
  value = aws_subnet.private[1].id
}

resource "aws_ssm_parameter" "db_secret_arn" {
  name  = "/devops-assessment/${var.environment}/db-secret-arn"
  type  = "String"
  value = aws_secretsmanager_secret.app_secrets.arn
}

resource "aws_ssm_parameter" "private_graphql_url" {
  name  = "/devops-assessment/${var.environment}/private-graphql-url"
  type  = "String"
  value = "http://${aws_lb.internal_graphql.dns_name}/graphql"
}

output "cloudfront_domain" {
  description = "CloudFront distribution domain for the React frontend"
  value       = aws_cloudfront_distribution.frontend.domain_name
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID for cache invalidation"
  value       = aws_cloudfront_distribution.frontend.id
}

output "frontend_s3_bucket" {
  description = "Private S3 bucket hosting frontend static assets"
  value       = aws_s3_bucket.frontend.bucket
}

output "ecr_repository_url" {
  description = "ECR repository URL for the private GraphQL server"
  value       = aws_ecr_repository.graphql_server.repository_url
}

output "rds_endpoint" {
  description = "Private RDS PostgreSQL endpoint"
  value       = aws_db_instance.postgres.endpoint
}

output "github_actions_role_arn" {
  description = "IAM Role ARN for GitHub Actions OIDC authentication"
  value       = aws_iam_role.github_actions_deploy.arn
}
