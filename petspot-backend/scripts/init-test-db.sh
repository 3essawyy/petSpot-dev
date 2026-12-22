#!/bin/bash
# Creates the petspot_test database automatically when the Docker container
# initialises for the first time. The main 'petspot' DB is created by POSTGRES_DB.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  SELECT 'CREATE DATABASE petspot_test'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'petspot_test')\gexec

  GRANT ALL PRIVILEGES ON DATABASE petspot_test TO petspot;
EOSQL
