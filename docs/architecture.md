# DevVault System Architecture

## Overview
This architecture implements a cost-optimized, secure, and scalable GraphQL serverless platform on AWS (`ap-southeast-2`) for **DevVault** (Snippets, Runbooks, Incident Notes with JWT Register/Login/Logout):
- **Frontend**: React (Vite + TypeScript) hosted in a private **Amazon S3** bucket behind **Amazon CloudFront** with Origin Access Control (OAC) and SSL/TLS (`redirect-to-https`).
- **API & Compute**: **API Gateway (HTTP + WebSocket)** invokes TypeScript **AWS Lambda** functions managed by **Serverless Framework**.
- **Private GraphQL Tier**: **AWS ECS Fargate** runs a containerized `graphql-yoga` server inside **private subnets**, fronted by an **internal ALB** accessible only from the Lambda security group.
- **Database**: **Amazon RDS for PostgreSQL 16** in **private subnets**, encrypted at rest, accessible only from Lambda and ECS Fargate security groups.
- **Security & Observability**: **AWS Secrets Manager** stores DB credentials and internal API keys; **AWS CloudWatch** collects logs, metrics, and triggers **SNS** alarms.
- **CI/CD & Rollback**: **GitHub Actions** (`kerthikdev/devault`) authenticates via **AWS OIDC**, runs unit tests and Terraform validation, deploys ECS/Lambda/Frontend, and performs automated or manual rollbacks.

## System & CI/CD Architecture Diagram

```mermaid
flowchart TB
    subgraph CICD["CI/CD Pipeline (GitHub Actions + OIDC)"]
        Dev["Developer Push / PR"] --> GHA["GitHub Actions (ci-cd.yml / rollback.yml)"]
        GHA -->|Assume Role via OIDC| IAM["AWS IAM OIDC Deploy Role"]
        GHA -->|Sync Dist & Invalidate| S3["Private S3 Bucket (React App)"]
        GHA -->|Serverless Deploy / Rollback| HTTPAPI["API Gateway + Lambda"]
        GHA -->|Build & Push Image| ECR["Amazon ECR"]
        ECR --> ECS["ECS Fargate: Private GraphQL Server"]
    end

    subgraph Edge["Edge & CDN"]
        User["Browser"] -->|HTTPS + SSL| CF["CloudFront Distribution (OAC)"]
        CF -->|SigV4| S3
    end

    subgraph Serverless["API Gateway & Lambda (Private VPC)"]
        User -->|HTTPS POST /graphql| HTTPAPI
        User -->|WSS /subscribe| WSAPI["API Gateway WebSocket API"]
        HTTPAPI --> QLambda["Lambda: graphqlQuery"]
        HTTPAPI --> MLambda["Lambda: graphqlMutation"]
        WSAPI --> WSLambda["Lambda: wsConnect / wsDisconnect / wsSubscribe"]
    end

    subgraph VPC["VPC (10.20.0.0/16) - Private Subnets"]
        QLambda -->|Port 80| IntALB["Internal ALB"]
        MLambda -->|Port 80| IntALB
        IntALB -->|Port 4000| ECS
        ECS -->|Port 5432| RDS[("RDS PostgreSQL 16 (Private)")]
        QLambda -->|Port 5432| RDS
        MLambda -->|Port 5432| RDS
        WSLambda -->|Port 5432| RDS
    end

    subgraph Platform["Security, Secrets & Monitoring"]
        SM["AWS Secrets Manager"]
        CW["CloudWatch Logs, Metrics & Alarms"]
        SNS["SNS Alert Topic"]
        QLambda -.-> SM
        ECS -.-> SM
        ECS -.-> CW
        QLambda -.-> CW
        RDS -.-> CW
        CW --> SNS
    end
```
