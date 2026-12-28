# It's hellfall

Like scryfall but for Hellscube. Also other stuff.

This is a yarn workspace monorepo

## [hellfall frontend UI](./packages/frontend/)

Core hellfall application. `/` is the daily front page (search + featured theme/cards); card search is at `/search`.

## [server](./packages/server/)

Discord OAuth, Firestore APIs (tags, changesets, daily front pages), catalog, and search. Deploy to Cloud Run (or similar); set `REACT_APP_AUTH_API_URL` in the main app for login and `/api/*`.

**Public API docs:** [`docs/api.md`](./docs/api.md) — canonical host `https://api.hellfall.skeleton.club` (legacy `https://api.skeleton.club` until DNS cutover). Also served at `GET /docs` on the API service.

## [shared](./packages/shared/)

The types, glue, and data that is used by the UI and server

## ["backend"](./packages/backend/)

Not the true backend, but this folder handles all the fetching, parsing, and transforming from the google sheet.

## [TODO](./TODO.md)

todo list

# Getting started/How to guides

You want to contribute? Great!

## Onetime setup

1. Download [VS Code](https://code.visualstudio.com/download), it is a great dev environment
2. Install [Node.js 20](https://nodejs.org/) (see `.node-version` / `.nvmrc`). Use `nvm use`, `fnm use`, or `asdf install` in the repo root to match.
3. Download [GitHub Desktop](https://desktop.github.com/), or not, it's just super easy to deal with
4. Install [yarn](https://yarnpkg.com/getting-started/install)
5. Clone this repo. Github Desktop > File > Clone Repo > https://github.com/bones-bones/hellfall.git

## After pulling down the repo you should

1. Open a terminal, cd into the repo
2. run `yarn run clean` (this deletes old version dependencies and old build output)
3. run `yarn` (this installs new tools and dependencies)

## To develop

1. Run `yarn run start`
2. Write code

## To connect the database

Before you can update the database from the [google sheet](https://docs.google.com/spreadsheets/d/1qqGCedHmQ8bwi-YFjmv-pNKKMjubZQUAaF7ItJN5d1g), you need an API key.

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in.
2. Click the project dropdown (select a project) in the top left, then create a new project.
3. Click the burger menu in the top left, then go to APIs & Services, then Library, then search for and enable Sheets.
4. Go to APIs & Services, then Credentials, then click Create Credentials, choosing API key.
5. For restrictions, choose Google Sheets API. Then click create. Then click Show key to get the key.
6. Copy `packages/backend/.env.example` to `packages/backend/.env` and set `GOOGLE_SHEETS_API_KEY` to your API key.

## Updating the database

Run `yarn run transform-hc` (this updates all datasets)

## Committing code

1. Open GitHub Desktop
2. Branch > New Branch > Bring changes
3. Push code
4. Branch > Create Pull Request

# General Concepts

## Card ids

`oracle_id` is the uuid for a card. aka every printing of lightning bolt has a single `oracle_id`

`id` this is the printing id. aka every printing of lightning bolt will have a unique id

`hcid` is the legacy HC id. Avoid using it these days
