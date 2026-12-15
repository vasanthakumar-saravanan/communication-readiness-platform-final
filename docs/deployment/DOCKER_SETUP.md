# Docker Development Setup

This guide explains how to run the Communication Readiness Platform using Docker Compose.

## Architecture

The platform consists of 5 services:

1. **PostgreSQL** (ankane/pgvector:v0.5.1) - Database with pgvector extension
2. **Redis** (redis:7-alpine) - Cache for sessions and Module 3 performance data
3. **Backend** (Node.js 22) - Express API server
4. **AI Service** (Python 3.12) - FastAPI service for LLM interactions
5. **Frontend** (Nginx) - React SPA served via nginx

## Prerequisites

- Docker Engine 20.10+ and Docker Compose V2
- Ports available: 3000, 5000, 5432, 6380, 8000
- 2GB+ available disk space for images
- 4GB+ RAM recommended

## Quick Start

1. **Clone and navigate to the project:**
   ```bash
   cd communication-readiness-platform-final
   ```

2. **Create backend/.env with required variables:**
   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env and set:
   # - JWT_SECRET (generate with: openssl rand -hex 32)
   # - LLM_PROVIDER, LLM_API_KEY, LLM_MODEL
   # - AI_INTERNAL_KEY
   # - POSTGRES_PASSWORD (required for Docker Compose)
   ```

3. **Build and start all services:**
   ```bash
   # Development (with defaults and exposed ports)
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
   
   # Production (requires POSTGRES_PASSWORD in .env, ports on 127.0.0.1 only)
   docker compose up -d --build
   ```

4. **Wait for health checks to pass (~30 seconds):**
   ```bash
   docker compose ps
   ```

5. **Run database migrations:**
   ```bash
   docker compose exec backend npm run migrate
   ```

6. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - AI Service: http://localhost:8000
   - PostgreSQL: localhost:5432
   - Redis: localhost:6380 (mapped from internal 6379)

## Configuration

### Security Best Practices ⚠️

**Production Security:**
- ✅ No hardcoded passwords in docker-compose.yml
- ✅ Database ports bound to 127.0.0.1 only (not 0.0.0.0)
- ✅ Passwords injected via environment variables
- ✅ Development overrides separated into docker-compose.dev.yml

**NEVER commit:**
- Real passwords to git
- Production `.env` files
- Database credentials in compose files

### Environment Variables

**Required in backend/.env for Docker Compose:**
```bash
# PostgreSQL credentials (REQUIRED)
POSTGRES_DB=comm_readiness
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<your-secure-password-here>

# Application secrets
JWT_SECRET=<generate-with-openssl-rand-hex-32>
AI_INTERNAL_KEY=<shared-secret>
LLM_PROVIDER=anthropic
LLM_API_KEY=<your-api-key>
LLM_MODEL=claude-sonnet-4-5
```

**How it works:**
- `docker-compose.yml` references `${POSTGRES_PASSWORD}` without defaults
- Values are read from `backend/.env` automatically
- Docker Compose substitutes variables at runtime
- Database URLs are constructed using these variables

### Port Mappings

| Service | Host Port | Container Port | Binding | Notes |
|---------|-----------|----------------|---------|-------|
| Frontend | 3000 | 80 | 0.0.0.0 | Nginx serves React SPA |
| Backend | 5000 | 5000 | 0.0.0.0 | Express API |
| AI Service | 8000 | 8000 | 0.0.0.0 | FastAPI |
| PostgreSQL | 5432 | 5432 | 127.0.0.1 | ⚠️ Localhost only (security) |
| Redis | 6380 | 6379 | 127.0.0.1 | ⚠️ Localhost only (security) |

**Security Notes:**
- PostgreSQL and Redis are bound to `127.0.0.1` only (not accessible from network)
- Use `docker-compose.dev.yml` override to expose on `0.0.0.0` for development
- In production, remove port mappings entirely (services communicate via internal Docker network)

## Service Dependencies

Services start in this order:
1. PostgreSQL (waits for `pg_isready`)
2. Redis (waits for `redis-cli ping`)
3. Backend (waits for postgres + redis health checks)
4. AI Service (waits for postgres health check)
5. Frontend (waits for backend to be up)

Health checks ensure each service is ready before dependent services start.

## Common Commands

### View logs
```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f ai-service
```

### Restart a service
```bash
docker compose restart backend
```

### Rebuild after code changes
```bash
# Rebuild specific service
docker compose up -d --build backend

# Rebuild all
docker compose up -d --build
```

### Run migrations
```bash
docker compose exec backend npm run migrate
```

### Access PostgreSQL shell
```bash
docker compose exec postgres psql -U postgres -d comm_readiness
```

### Access Redis CLI
```bash
docker compose exec redis redis-cli
```

### Stop all services
```bash
docker compose down
```

### Stop and remove volumes (WARNING: deletes data)
```bash
docker compose down -v
```

## Development Workflow

### Local Development (without Docker)
If you prefer to run services locally:
1. Use `backend/.env` with localhost addresses
2. Run PostgreSQL and Redis separately (or use Docker just for them)
3. `npm run dev` in backend and frontend
4. `uvicorn app.main:app --reload` in ai-service

### Docker Development
If you prefer Docker for everything:
1. Code changes in `backend/src` or `frontend/src` require rebuild
2. Use `docker compose up -d --build <service>` after changes
3. Hot reload is not configured by default
4. Consider volume mounts for development (see docker-compose.override.yml below)

### Hot Reload (Optional)
Create `docker-compose.override.yml` for development hot reload:
```yaml
services:
  backend:
    volumes:
      - ./backend/src:/app/src
    command: npm run dev

  frontend:
    volumes:
      - ./frontend/src:/app/src
```

## Troubleshooting

### Port conflicts
**Error:** `bind: address already in use`

**Solution:**
```bash
# Check what's using the port
netstat -ano | findstr :5432  # Windows
lsof -i :5432                 # Linux/Mac

# Stop conflicting service or change port in docker-compose.yml
```

### Database connection refused
**Error:** `Error: connect ECONNREFUSED`

**Check:**
1. Is postgres service healthy? `docker compose ps`
2. Did migrations run? `docker compose exec backend npm run migrate`
3. Is DATABASE_URL correct in `.env.docker`?

### Services crash on startup
**Check logs:**
```bash
docker compose logs backend
docker compose logs ai-service
```

**Common causes:**
- Missing environment variables in `backend/.env`
- Database not ready (health check failed)
- Port conflicts

### Redis connection issues
Redis is on port **6380** (host) but **6379** (container).

If backend can't connect:
- Check `REDIS_URL=redis://redis:6379` in `.env.docker`
- Verify redis service is healthy: `docker compose ps`

### Rebuilds not picking up changes
```bash
# Force rebuild without cache
docker compose build --no-cache backend

# Remove old images
docker image prune -a
```

## Production Deployment

For production, you'll need to:

1. **Use production-grade secrets:**
   - Strong `JWT_SECRET`
   - Secure database passwords
   - API keys for LLM provider

2. **Configure proper nginx:**
   - SSL/TLS certificates
   - Reverse proxy configuration
   - Rate limiting
   - CORS policies

3. **Set up backups:**
   - PostgreSQL: Regular pg_dump
   - Volume snapshots

4. **Health monitoring:**
   - Use health check endpoints
   - Set up alerts for service failures

5. **Resource limits:**
   ```yaml
   deploy:
     resources:
       limits:
         cpus: '1'
         memory: 1G
   ```

6. **Don't expose database ports:**
   Remove `ports:` from postgres and redis in production

## Migration Guide

### From localhost development to Docker

1. **Backup your database:**
   ```bash
   pg_dump -U postgres comm_readiness > backup.sql
   ```

2. **Start Docker services:**
   ```bash
   docker compose up -d
   ```

3. **Restore database:**
   ```bash
   docker compose exec -T postgres psql -U postgres comm_readiness < backup.sql
   ```

4. **Verify:**
   ```bash
   curl http://localhost:5000/api/health
   ```

## Service Health Checks

All services expose health endpoints:

- **Backend:** `GET http://localhost:5000/api/health`
  ```json
  {"status":"ok","service":"backend"}
  ```

- **AI Service:** `GET http://localhost:8000/health`
  ```json
  {"status":"ok","service":"ai-service","llm_provider":"LLMClient"}
  ```

- **Frontend:** `GET http://localhost:3000/` (returns HTML)

## Network Architecture

All services communicate via Docker's internal network:

```
frontend:3000 → backend:5000 → postgres:5432
                  ↓             ↑
            ai-service:8000 ----+
                  ↓
              redis:6379
```

Host machines access via published ports.

## Volume Management

### Data Persistence

Two named volumes store persistent data:
- `postgres_data` - Database files
- `redis_data` - Redis snapshots (RDB)

### Backup volumes
```bash
docker run --rm -v communication-readiness-platform-final_postgres_data:/data -v $(pwd):/backup alpine tar czf /backup/postgres_backup.tar.gz /data
```

### Restore volumes
```bash
docker run --rm -v communication-readiness-platform-final_postgres_data:/data -v $(pwd):/backup alpine tar xzf /backup/postgres_backup.tar.gz -C /
```

## CI/CD Integration

Example GitHub Actions workflow:
```yaml
- name: Build and test
  run: |
    docker compose -f docker-compose.yml -f docker-compose.test.yml up --build --abort-on-container-exit
    docker compose down
```

## Support

For issues:
1. Check logs: `docker compose logs -f`
2. Verify health: `docker compose ps`
3. Review this guide's troubleshooting section
4. Check AUDIT_REPORT files for known issues

---

**Last Updated:** 2026-12-14  
**Docker Compose Version:** V2  
**Maintainers:** Communication Readiness Platform Team
