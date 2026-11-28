variable "project_name" {
  description = "Project prefix for all AWS resources"
  type        = string
  default     = "devops-graphql"
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.20.0.0/16"
}

variable "db_name" {
  description = "PostgreSQL database name"
  type        = string
  default     = "appdb"
}

variable "db_username" {
  description = "PostgreSQL master username"
  type        = string
  default     = "appadmin"
}

variable "db_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t4g.micro"
}

variable "enable_rds_read_replica" {
  description = "Whether to provision an RDS read replica for read scaling"
  type        = bool
  default     = false
}

variable "acm_certificate_arn" {
  description = "Optional ACM certificate ARN (in us-east-1) for CloudFront custom domain"
  type        = string
  default     = ""
}

variable "custom_domain_name" {
  description = "Optional custom domain name for CloudFront"
  type        = string
  default     = ""
}

variable "github_repo" {
  description = "GitHub repository in owner/repo format for OIDC trust policy"
  type        = string
  default     = "owner/mid-level-devops-assessment"
}

variable "alert_email" {
  description = "Optional email address for CloudWatch SNS alarm notifications"
  type        = string
  default     = ""
}
