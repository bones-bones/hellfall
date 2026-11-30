# Welcome to the UI of hellfall!

Some interesting parts include...

## Front page

`/` is a Scryfall-style home: search bar plus today’s six-card feature (theme hidden until “Show theme”). Search results live at `/search` (legacy `/?q=` deep links redirect there).

| Route                | Who                   | What                                 |
| -------------------- | --------------------- | ------------------------------------ |
| `/`                  | Everyone              | Home + today’s front page            |
| `/search`            | Everyone              | Card search                          |
| `/themes`            | Everyone              | Archive of past shown themes         |
| `/front-page/submit` | Discord guild members | Queue or replace one theme + 6 cards |
| `/front-page/admin`  | Admins                | Remove queued/shown configs          |

Needs `REACT_APP_AUTH_API_URL` so the UI can call `/api/frontpage/*` (see [server README](../server/README.md)).

## Cube Resources

This page hosts descriptions and things needed to play cubes. Cockatrice, Draftmancer, MPC autofill, etc.

## Deck Builder

A kind of janky text box for users to put decklists in, then export files for TTS, etc

## Draft

To be deleted

## Hellfall

Probably deserves it's own readme. The search code. Heavily based off of Scryfall at this point.
