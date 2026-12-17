ALTER TABLE public.learning_events DROP CONSTRAINT IF EXISTS learning_events_event_type_check;
ALTER TABLE public.learning_events ADD CONSTRAINT learning_events_event_type_check CHECK (event_type IN ('quiz_attempt','lesson_completed','flashcard_review','study_session','note_generated'));
