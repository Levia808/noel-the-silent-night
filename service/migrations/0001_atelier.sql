CREATE TABLE gifts (
 id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, draft TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','disabled','archived')),
 published TEXT, updated INTEGER NOT NULL,
 FOREIGN KEY(id,published) REFERENCES versions(gift,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE versions (
 id TEXT PRIMARY KEY, gift TEXT NOT NULL REFERENCES gifts(id), visual TEXT NOT NULL,
 letter TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(gift,id)
);
CREATE TABLE codes (
 id TEXT PRIMARY KEY, gift TEXT NOT NULL REFERENCES gifts(id), digest TEXT UNIQUE NOT NULL,
 sealed TEXT NOT NULL, starts INTEGER NOT NULL, expires INTEGER, access INTEGER, retired INTEGER,
 UNIQUE(gift,id), CHECK(expires IS NULL OR starts < expires)
);
CREATE UNIQUE INDEX current_code ON codes(gift) WHERE retired IS NULL;
CREATE TABLE claims (
 id TEXT PRIMARY KEY, gift TEXT NOT NULL, code TEXT NOT NULL UNIQUE, version TEXT NOT NULL,
 request TEXT UNIQUE NOT NULL, credential TEXT UNIQUE NOT NULL, claimed INTEGER NOT NULL,
 access INTEGER, seen INTEGER NOT NULL, ready INTEGER, revealed INTEGER, revoked INTEGER,
 FOREIGN KEY(gift,code) REFERENCES codes(gift,id), FOREIGN KEY(gift,version) REFERENCES versions(gift,id)
);
CREATE UNIQUE INDEX current_claim ON claims(gift) WHERE revoked IS NULL;
CREATE TABLE replays (claim TEXT REFERENCES claims(id), event TEXT, PRIMARY KEY(claim,event));
CREATE TABLE templates (id TEXT PRIMARY KEY, sealed TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE audit (id INTEGER PRIMARY KEY, action TEXT NOT NULL, target TEXT, at INTEGER NOT NULL);
CREATE TABLE flows (state TEXT PRIMARY KEY, browser TEXT NOT NULL, verifier TEXT NOT NULL, expires INTEGER NOT NULL, session TEXT, purpose TEXT);
CREATE TABLE sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL, seen INTEGER NOT NULL, purpose TEXT, until INTEGER);
