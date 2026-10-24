\set ON_ERROR_STOP on
CREATE ROLE research_test_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
DO $$ BEGIN
 EXECUTE format('CREATE ROLE research_test_runner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L',
   btrim(pg_read_file('/run/research-test/runner-password'),E'\n\r '));
END $$;
CREATE DATABASE research_test OWNER research_test_owner TEMPLATE template0;
REVOKE ALL ON DATABASE research_test FROM PUBLIC;
REVOKE CONNECT,TEMPORARY ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT,TEMPORARY ON DATABASE template1 FROM PUBLIC;
GRANT CONNECT,CREATE,TEMPORARY ON DATABASE research_test TO research_test_runner;
\connect research_test
ALTER SCHEMA public OWNER TO research_test_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE,CREATE ON SCHEMA public TO research_test_runner;
CREATE SCHEMA test_identity AUTHORIZATION research_test_owner;
CREATE TABLE test_identity.instance (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 instance_id uuid NOT NULL,
 purpose text NOT NULL CHECK(purpose='research-tests')
);
INSERT INTO test_identity.instance(instance_id,purpose)
 VALUES(btrim(pg_read_file('/run/research-test/instance-id'),E'\n\r ')::uuid,'research-tests');
ALTER TABLE test_identity.instance OWNER TO research_test_owner;
REVOKE ALL ON SCHEMA test_identity FROM PUBLIC;
REVOKE ALL ON test_identity.instance FROM PUBLIC;
GRANT USAGE ON SCHEMA test_identity TO research_test_runner;
GRANT SELECT ON test_identity.instance TO research_test_runner;
