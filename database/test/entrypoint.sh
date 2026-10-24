#!/bin/sh
set -eu
umask 077
mkdir -p /run/research-test
cp /run/secrets/test_runner_password /run/research-test/runner-password
cp /run/secrets/test_instance_id /run/research-test/instance-id
chown -R postgres:postgres /run/research-test
chmod 700 /run/research-test
exec /usr/local/bin/docker-entrypoint.sh "$@"
