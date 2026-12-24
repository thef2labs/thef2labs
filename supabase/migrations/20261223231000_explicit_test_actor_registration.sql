-- Historical test classification is an operator-reviewed development data task,
-- not a portable rule about deleted accounts. Undo the initial seed in every
-- deployment; the development operator may restore explicitly reviewed IDs.
-- New harness registrations have different timestamps and remain unchanged.
delete from private.development_test_actors t
using private.app_migrations m
where m.name='20261223230000_curated_development_history.sql'
  and t.registered_at=m.applied_at;
