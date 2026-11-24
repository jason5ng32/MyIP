-- Revealed Cyber Archetypes counted per server-local day: aggregate only, nothing about who reported.
CREATE TABLE cyber_atlas_tally (
    day date NOT NULL,
    code text NOT NULL,
    count integer NOT NULL DEFAULT 0,
    PRIMARY KEY (day, code)
);
