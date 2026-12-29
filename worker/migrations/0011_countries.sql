CREATE TABLE country_facts (
  code TEXT NOT NULL,
  field TEXT NOT NULL,
  data TEXT NOT NULL,
  checked INTEGER NOT NULL,
  PRIMARY KEY (code, field)
);
