CREATE OR REPLACE FUNCTION guard_consumer_durable_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  IF OLD.kind IN ('CONTRACT','DSA_MOD') THEN RAISE EXCEPTION 'CONSUMER_DURABLE_EVIDENCE_IMMUTABLE'; END IF;
  RETURN OLD;
 END IF;
 IF OLD.kind IN ('CONTRACT','DSA_MOD') AND ROW(NEW.id,NEW."requestKey",NEW.fingerprint,NEW.kind,NEW.locale,NEW.email,NEW.declaration,NEW.receipt,NEW."receivedAt",NEW."affectedUserId") IS DISTINCT FROM ROW(OLD.id,OLD."requestKey",OLD.fingerprint,OLD.kind,OLD.locale,OLD.email,OLD.declaration,OLD.receipt,OLD."receivedAt",OLD."affectedUserId") THEN
 RAISE EXCEPTION 'CONSUMER_DURABLE_EVIDENCE_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION guard_consumer_contract_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parentkind TEXT;
BEGIN
 SELECT kind INTO parentkind FROM "ConsumerRightsRequest" WHERE id=OLD."requestId";
 IF TG_OP='DELETE' THEN
  IF parentkind IN ('CONTRACT','DSA_MOD') THEN RAISE EXCEPTION 'CONSUMER_DURABLE_DELIVERY_IMMUTABLE'; END IF;
  RETURN OLD;
 END IF;
 IF parentkind IN ('CONTRACT','DSA_MOD') AND ROW(NEW.id,NEW."requestId",NEW.kind,NEW."targetEmail",NEW."messageText",NEW."messageSubject") IS DISTINCT FROM ROW(OLD.id,OLD."requestId",OLD.kind,OLD."targetEmail",OLD."messageText",OLD."messageSubject") THEN
 RAISE EXCEPTION 'CONSUMER_DURABLE_DELIVERY_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "ConsumerRightsMail_durable_text" BEFORE UPDATE OR DELETE ON "ConsumerRightsMail" FOR EACH ROW EXECUTE FUNCTION guard_consumer_contract_delivery();
