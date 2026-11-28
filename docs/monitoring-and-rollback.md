# Monitoring, Scaling & Rollback Strategy

## 1. Monitoring & Alerts (AWS CloudWatch)
- **CloudWatch Logs**:
  - ECS Fargate logs stream to `/ecs/<project>-<env>-graphql-server` (14-day retention).
  - Lambda logs retain for 14 days with AWS X-Ray active tracing enabled (`tracing.lambda: true`).
  - RDS exports `postgresql` and `upgrade` logs to CloudWatch.
- **CloudWatch Alarms** (wired to SNS topic `<project>-<env>-alerts`):
  - **Lambda Errors**: Triggers if `Errors > 3` within 1 minute (`devops-graphql-dev-lambda-errors`).
  - **Lambda Latency**: Triggers if average `Duration > 3000 ms` across 2 periods (`devops-graphql-dev-lambda-high-latency`).
  - **Lambda Invocations**: Triggers if `Invocations > 1000` within 1 minute (`devops-graphql-dev-lambda-high-invocations`).
  - **ECS High CPU**: Triggers if `CPUUtilization > 80%` for 2 consecutive 1-minute periods (`devops-graphql-dev-ecs-high-cpu`).
  - **RDS High CPU**: Triggers if `CPUUtilization > 80%` for 2 consecutive 1-minute periods (`devops-graphql-dev-rds-high-cpu`).
  - **RDS Connections**: Triggers if `DatabaseConnections > 60` for 2 consecutive 1-minute periods (`devops-graphql-dev-rds-high-connections`).

## 2. Scaling Strategy
- **AWS Lambda**: Scales automatically per concurrent request; `reservedConcurrency: 20` prevents runaway downstream RDS connection exhaustion.
- **ECS Fargate**: Application Auto Scaling (`aws_appautoscaling_policy`) targets `70%` average CPU utilization, scaling between `1–6` tasks (`2–6` in `prod`) with 60s scale-out / 120s scale-in cooldowns.
- **AWS RDS**: Storage autoscaling (`allocated_storage = 20`, `max_allocated_storage = 100` GB). Optional read replica (`enable_rds_read_replica = true`) for read-heavy workloads.

## 3. Rollback Strategy
1. **ECS Fargate Circuit Breaker**: `deployment_circuit_breaker { enable = true, rollback = true }` automatically rolls back unhealthy container deployments before draining healthy tasks.
2. **CI/CD Automated Rollback**: In `.github/workflows/ci-cd.yml`, if `serverless deploy` or the post-deploy smoke test fails, the `Automatic Rollback on Deployment Failure` step runs `npx serverless@3 rollback`.
3. **Manual Rollback Workflow**: `.github/workflows/rollback.yml` (`workflow_dispatch`) allows operators to roll back Serverless Framework to a specific deployment timestamp and/or revert ECS Fargate to a known-good task definition revision.
