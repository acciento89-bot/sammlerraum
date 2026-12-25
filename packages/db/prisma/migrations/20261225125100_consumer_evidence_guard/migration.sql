CREATE FUNCTION guard_consumer_durable_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.kind IN ('CONTRACT','DSA_MOD') AND (TG_OP='DELETE' OR ROW(NEW.id,NEW."requestKey",NEW.fingerprint,NEW.kind,NEW.locale,NEW.email,NEW.declaration,NEW.receipt,NEW."receivedAt",NEW."affectedUserId") IS DISTINCT FROM ROW(OLD.id,OLD."requestKey",OLD.fingerprint,OLD.kind,OLD.locale,OLD.email,OLD.declaration,OLD.receipt,OLD."receivedAt",OLD."affectedUserId")) THEN
 RAISE EXCEPTION 'CONSUMER_DURABLE_EVIDENCE_IMMUTABLE';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "ConsumerRightsRequest_durable_text" BEFORE UPDATE OR DELETE ON "ConsumerRightsRequest" FOR EACH ROW EXECUTE FUNCTION guard_consumer_durable_text();
