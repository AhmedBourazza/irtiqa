# PostgreSQL + pgTAP + shim Supabase, pour les tests locaux de RLS et de l'API.
# PG_IMAGE est surchargeable (ex. postgres:17-bookworm) ; par défaut l'image locale pour économiser l'espace disque.
ARG PG_IMAGE=postgres:latest
FROM ${PG_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends "postgresql-${PG_MAJOR}-pgtap" "postgresql-${PG_MAJOR}-pgvector" \
  && rm -rf /var/lib/apt/lists/*
COPY shim.sql /docker-entrypoint-initdb.d/00-supabase-shim.sql
