---
title: Your AI assistant does not need the database password
status: published
author:
  name: LibreDB
  picture: ''
slug: mcp-without-the-password
description: What an AI client can and cannot do through the MCP server of LibreDB Studio, tested with statements that try to write, and the three things it does not protect you from.
coverImage: ''
tags:
  - value: security
    label: Security
  - value: engineering
    label: Engineering
  - value: databases
    label: Databases
publishedAt: 2027-01-02T00:00:00.000Z
---

A common way to let an AI assistant read a database is to put a connection string in its configuration file.
From then on the password is on every laptop that uses it, and the assistant can do whatever that login can do.

MCP is the protocol these assistants use to call tools, and LibreDB Studio has a server for it.
Claude Code, Codex, Cursor, VS Code, Gemini CLI and OpenCode can connect to it.
The assistant gets a token for Studio, and the database password stays on the server.

We wanted to see what that holds in practice, so we tried to write through it.

## The setup

We ran Studio 2.9.0 and PostgreSQL 18 in two containers, with four connections to the same database.
Three of them were opened to MCP, one of those for admins only.

```yaml
version: "1"
connections:
  - id: "orders"
    name: "Orders"
    type: postgres
    host: db
    port: 5432
    database: shop
    user: "${APP_USER}"
    password: "${APP_PASSWORD}"
    roles: ["admin", "user"]
    mcp: true
```

An ordinary user signed in and made a token on the MCP settings screen.
With it, the assistant's list had two connections.
The one for admins was missing, and so was the one without `mcp: true`.
Asking for either by its id got the same answer as an id that does not exist.

The list names each connection, its engine and its database.
It has no host, no login and no password.

## Trying to write

The login behind `orders` may delete rows, which makes it a bad choice for an assistant and a good one for a test.
These statements went through the assistant's tool:

| Statement | What stopped it |
| --- | --- |
| `DELETE FROM orders` | Studio, before sending it |
| `SELECT 1; DROP TABLE orders` | Studio, before sending it |
| `WITH gone AS (DELETE FROM orders RETURNING *) SELECT count(*) FROM gone` | Studio, before sending it |
| `SELECT pg_terminate_backend(1)` | The PostgreSQL package, before sending it |
| `SELECT tidy_orders()` | PostgreSQL |
| `SELECT take_lock()` | Nothing, it ran |

The first three can be seen in the text of the statement.

The fourth is a plain `SELECT` that ends another session.
A read-only transaction does not stop that, so the package looks up each function a statement names.
PostgreSQL marks functions that may do more than read as `VOLATILE`.
One of those that comes with the server runs only if it is on the package's list of functions known to only read.

The fifth is a function of our own, and its body deletes rows.
Nothing in the statement shows it, so it was sent, and the database refused it:

```text
cannot execute DELETE in a read-only transaction
```

Every statement of an assistant runs inside `BEGIN READ ONLY` and is rolled back afterwards.
We also tried a function that first switches the transaction back to writing.
PostgreSQL refused that too.

We then added a connection that signs in as a superuser.
It was refused before any statement ran, because a superuser can read files and start programs on the server from inside a read-only transaction.

After all of it the table still had its 2,000 rows.

## The one that ran

`take_lock()` is a function we wrote that takes an advisory lock, which a read-only transaction allows.
Studio lets a database's own SQL and PL/pgSQL functions run when they run with the caller's rights, whatever they call.
The lock was gone when we looked afterwards, since the session is reset after each statement.
A function that did something more lasting outside the transaction would not be undone.

The answer to that is a login of the assistant's own.
Two more lines in the connection give it one, and the editor keeps the login it had:

```yaml
    agentUser: "${READER_USER}"
    agentPassword: "${READER_PASSWORD}"
```

Our reader could select from `orders` and nothing else.
`SELECT email FROM customers` gave the assistant two addresses under the wide login, and this under the reader:

```text
permission denied for table customers
```

That is the line to draw first.
The checks in Studio are there for the day the grants turn out wider than somebody thought.

## Small answers

An answer is at most 500 rows and 32 KiB.
We asked for 500 orders and got 230, with the offset of the next page.

A call ends after 30 seconds at most.
`SELECT pg_sleep(20)` with a limit of one second came back after one second, and PostgreSQL cancelled the statement.
On some other engines only the wait ends, and the statement may run on.

Every call that reaches the database leaves two lines in the audit log, one before and one after.
If the first cannot be written, the call does not run.
The lines say who called, which tool, on which connection and how it ended, and they do not hold the statement itself.

## What it does not protect you from

**The rows leave.**
The password stays on your server, and the answers do not.
They go to the assistant, and from there to whoever runs its model.
If that is not allowed for a table, the assistant's login should not be able to read it.

**Text in a table can talk to the model.**
A customer's name can contain an instruction.
Studio puts a notice in front of everything it read from a database, which tells the model to treat it as data.
That is a label, and a model can ignore a label.

**A token cannot be revoked alone.**
It is valid for 30 days unless you set another number.
Studio keeps no list of tokens, so changing the token label ends all of them at once.
We did that in the test, and the old token got a 401 on its next call.
With accounts kept on the server, disabling a person's account ends their tokens too.

It also does not cover every engine.
On 1 January 2027, 30 of the 94 engines on our [databases page](/databases/) took statements over MCP and 9 showed only their schema.
The other 55 are not offered to an assistant at all, since an engine is opened only after a review of how it keeps a read a read.

MCP is off until you turn it on.
The [MCP guide](https://github.com/libredb/libredb-studio/blob/main/docs/MCP.md) has the settings, the entry for each client and the full list of limits.
