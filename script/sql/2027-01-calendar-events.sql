-- Calendar tab: agency events. Additive only, safe to run more than once.
CREATE TABLE IF NOT EXISTS calendar_events (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_code text NOT NULL,
  title text NOT NULL,
  event_date text NOT NULL,
  event_time text,
  location text,
  notes text,
  created_by text NOT NULL,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calendar_events_agency_date_idx ON calendar_events (agency_code, event_date);
