# Mid-Level DevOps Assessment: GraphQL-Based Serverless Architecture with RDS Integration

## Project Overview
Design, implement, and deploy a scalable serverless GraphQL architecture on AWS, integrated with a CI/CD pipeline (GitHub Actions) and a managed relational database (AWS RDS) inside a private VPC subnet.

---

## Requirements & Deliverables Breakdown

| # | Area | Core Task | Key Deliverables & Best Practices |
|---|------|-----------|-----------------------------------|
| 1 | **Frontend Setup** | React app interacting with the backend GraphQL API | Cost-optimized AWS hosting (**S3 + CloudFront**), caching policies, Origin Access Control (OAC), and **ACM SSL/TLS** certificates. |
| 2 | **Backend Setup (AWS Lambda)** | TypeScript + Node.js Lambda functions for GraphQL operations (queries, mutations, subscriptions) | Configured and deployed via **AWS SAM** or **Serverless Framework**. |
| 3 | **Private GraphQL Server** | Private GraphQL server on **AWS ECS Fargate** | Deployed in private subnets, secured with IAM task/execution roles and security groups, scalable via Fargate. |
| 4 | **RDS Database Setup** | Managed **PostgreSQL** or **MySQL** RDS instance | Provisioned in private subnets with strict VPC security groups; accessible by Lambda functions and the ECS Fargate GraphQL server. |
| 5 | **Lambda + GraphQL + RDS Integration** | Connect Lambdas with both the private GraphQL server and RDS | VPC-attached Lambdas (or RDS Proxy for connection pooling), seamless query/mutation data flow. |
| 6 | **CI/CD Pipeline** | Automated build, test, and deployment via **GitHub Actions** | Separate/staged workflows for frontend and backend, automated tests & validation before production deploy. |
| 7 | **Monitoring & Alerts** | **AWS CloudWatch** Logs, Metrics, and Alarms | Alarms on Lambda errors/latency/invocations, ECS CPU/memory/task health, and RDS connections/CPU/storage. |
| 8 | **Access Control (IAM)** | Least-privilege **AWS IAM** roles and policies | Scoped roles for Lambda, ECS tasks, RDS access, and GitHub Actions (OIDC federation recommended). |
| 9 | **Secrets & Env Management** | **AWS Secrets Manager** + GitHub Actions integration | Store DB credentials, API keys, and tokens in Secrets Manager; inject securely at runtime/deploy time. |
| 10 | **Scaling Strategy** | Auto Scaling across compute and database tiers | ECS Fargate target-tracking scaling, Lambda concurrency/provisioned concurrency, RDS storage autoscaling & read replicas (if needed). |
| 11 | **Rollback Strategy** | Automated rollback on deployment failure | Serverless Framework / SAM CloudFormation rollback, ECS circuit breaker, and GitHub Actions failure-handling/revert workflows. |
| 12 | **Final Documentation** | Architecture diagram + operational docs | System diagram, deploy/test guide, IAM & security configs, CI/CD docs, DB best practices, monitoring & rollback runbooks. |

---

## Proposed Folder Structure

```text
mid-level-devops-assessment/
├── frontend/               # React + TypeScript application (S3 + CloudFront deployment)
├── backend-lambda/         # TypeScript Node.js Lambda functions (SAM or Serverless Framework)
├── graphql-server/         # Private GraphQL server (Dockerized for AWS ECS Fargate)
├── infrastructure/         # IaC (VPC, Subnets, RDS, IAM, CloudWatch, Secrets Manager, CloudFront/S3)
├── .github/
│   └── workflows/          # GitHub Actions CI/CD & rollback pipelines
├── docs/                   # Architecture diagrams, runbooks, IAM/DB/monitoring documentation
└── README.md               # This analysis and project index
```

---

## High-Level Architecture

```mermaid
flowchart LR
    User["User / Browser"] -->|HTTPS / ACM SSL| CF["CloudFront + S3 (React App)"]
    CF -->|GraphQL API| APIGW["API Gateway / AppSync"]
    APIGW --> Lambda["AWS Lambda (Node.js / TS)"]
    Lambda -->|Private VPC| ECS["ECS Fargate (Private GraphQL Server)"]
    Lambda -->|Private VPC| RDS[("AWS RDS (PostgreSQL / MySQL)")]
    ECS -->|Private VPC| RDS
    Lambda -.->|Read Secrets| SM["AWS Secrets Manager"]
    ECS -.->|Read Secrets| SM
    Lambda -.->|Logs & Alarms| CW["AWS CloudWatch"]
    ECS -.->|Logs & Alarms| CW
    RDS -.->|Metrics & Alarms| CW
    GHA["GitHub Actions CI/CD"] -->|OIDC / IAM| CF
    GHA -->|Deploy| Lambda
    GHA -->|Build & Push ECR / Deploy| ECS
```

---

## Recommended Implementation Decisions to Confirm
1. **IaC & Serverless Tooling**: Serverless Framework (`serverless.yml`) vs. AWS SAM (`template.yaml`) + Terraform/CDK for VPC/RDS/ECS/CloudFront. *(Note: The Rollback Strategy section explicitly mentions Serverless Framework alongside GitHub Actions.)*
2. **RDS Engine**: PostgreSQL (recommended with `pg` / Prisma / Drizzle + optional RDS Proxy for Lambda connection pooling) vs. MySQL.
3. **GraphQL Server Stack**: Apollo Server or GraphQL Yoga (Node.js + TypeScript) in a Docker container on ECS Fargate.
4. **GraphQL Subscriptions**: API Gateway WebSocket API + Lambda or AWS AppSync / ECS WebSocket support.
