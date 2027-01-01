---
title: Ten people, 100,000 rows each, 512 MiB
status: published
author:
  name: LibreDB
  picture: ''
slug: ten-readers-in-512-mib
description: How LibreDB Studio 2.9.0 reads large results without holding them whole, the Node.js timer that kept every answered request in memory for 70 seconds, and where the limits are now.
coverImage: ''
tags:
  - value: engineering
    label: Engineering
  - value: databases
    label: Databases
publishedAt: 2027-01-01T16:00:00.000Z
---

LibreDB Studio is one Node.js process that serves everybody.
When that process runs out of memory, it ends for everybody at once.

For most of December our Helm chart gave it 512 MiB, with 384 MiB of that for the JavaScript heap.
In the middle of the month we measured what this holds, and it held less than we thought.
Most of this post is about rows, but the first crash had nothing to do with them.

## 49 seconds

The test was 100 signed-in users, each sending two small queries a second, which is the most the default rate limit allows.
The server reached its heap limit after 49 seconds and 9,719 answered requests.

Every one of those requests was finished, and every one was still in memory.
Each held about 27 KB for 70 seconds after its answer had been sent.
For 9,719 requests that is about 260 MB, on top of the roughly 100 MB the server needs anyway.

The cause was one line, the one that gives a database call its deadline:

```js
const signal = AbortSignal.any([caller, AbortSignal.timeout(70_000)]);
```

Nothing can clear the timer inside `AbortSignal.timeout`.
While a timer waits, Node.js also keeps the async context it was created in.
Under Next.js that context is the whole request: the socket, the request and the response.

You can see this without Studio.
We ran 2,000 pretend requests of about 24 KB each, every one with its work already done, and then forced a garbage collection.
This is what stayed in the heap on Node.js 26.15:

| What each request left behind | Still in memory |
| --- | --- |
| Nothing | 0.1 MiB |
| `AbortSignal.timeout` alone | 0.1 MiB |
| `AbortSignal.timeout` inside `AbortSignal.any` | 48.1 MiB |
| `setTimeout`, not cleared | 46.9 MiB |
| `setTimeout`, cleared | 0.1 MiB |

Node.js 22 and 24 gave the same picture.
The second row is why this is easy to miss: on its own, the signal is collected and takes its timer with it.

The fix is an `AbortController` with a `setTimeout` that is cleared as soon as the call settles.
The [same test](https://github.com/libredb/libredb-studio/pull/3546) then ran for its full 150 seconds and 29,982 answers, with the heap at 106 MB.
That fix shipped in 2.1.0 on 15 December, so if you run 2.0.0, update.

## The same rows, several times over

With that gone, memory followed the size of the results.

Studio shows a page of a result, 500 rows unless you ask for more.
For many engines, though, the whole answer was read first, or a very large part of it, and the page was cut from that.
Then the rows of the page stood in memory as JavaScript values, and once more as the JSON text on its way to the browser.

The engine packages now read rows as Studio asks for them, and stop holding what the page does not need.
These are measurements from the pull requests that changed each package:

| Engine | What was read | Before | After |
| --- | --- | --- | --- |
| ClickHouse | 500 rows of a million | 1,039 MiB | 81 MiB |
| SQL Server | 500 rows of a million | 1,015 MiB | 90 MiB |
| Druid | 500 rows of a million | 642 MiB | 79 MiB |
| Trino | 500 rows of 200,000 | 293 MiB | 84 MiB |
| MySQL | a page of a million rows of 200 characters | 723 MiB | 300 MiB |
| Redis | `GET` of a 400 MiB value, refused | 1,787 MiB | 79 MiB |

Each row was measured with its own setup, and the SQL Server and Druid figures are growth rather than the whole process, so compare the two columns and not the engines.

The first rows also arrive sooner, because nobody waits for the rest.
On Trino that page came after 0.4 seconds instead of 3.7, and on ClickHouse after 24 milliseconds instead of 1.8 seconds.

## Text outside the heap, and a queue

The rows that are shown still have to reach the browser.
Each batch is now written as text the moment it is read, into small buffers outside the JavaScript heap.
The answer leaves a piece at a time, and the next piece goes out when the browser has taken the one before.

One long value gets the same treatment.
Writing a text of 30 MB as JSON used to need 204 MiB on top of the text itself, and now needs 18.

All answers together may hold 96 MiB of rows.
A page that finds no room waits for another answer to leave, for as long as its statement is allowed to run.
Waiting is slower than being served at once, and a lot better than a restart.

With [that change](https://github.com/libredb/libredb-studio/pull/4037), in a container of 512 MiB and against PostgreSQL:

| Readers at the same time | Peak memory of the container |
| --- | --- |
| 1, a page of 100,000 rows | 272 MiB |
| 10, a page of 100,000 rows each | 455 MiB |
| 10, 5,000 rows each, six times over | 271 MiB, down from 392 |

## A bigger container now helps

Our images used to fix the heap at 384 MiB.
Somebody who gave the container 4 GiB still had a server that stopped at 384.

The heap now follows the container: half of its memory, up to a heap of 2 GiB, or 4 GiB from 15 GiB of memory on.
The server prints what it found when it starts:

```text
Memory  ->  1 GiB, heap up to 536 MiB
```

## Where the limits are

**Not every engine reads this way.**
In 2.9.0 about 25 packages still read an answer whole, most of them up to 32 MiB.
Ten people who each ask such an engine for a 30 MB page at the same moment end a server with 512 MiB.
With 1 GiB and the chart's heap setting, the same test peaked at 750 MiB and everyone got an answer.

**A waiting page keeps its database connection.**
When many large pages wait at once, they can use up the connections of a database before the memory of the server.

**Some connections are closed after a large read.**
On PostgreSQL, MySQL and SQL Server, a connection that read more than 4 MiB for one statement is closed afterwards, because the kernel keeps the receive buffer it grew.
What a `SET` or a temporary table left in that session goes with it.
While a transaction is open, the connection stays until the transaction ends.

**Some answers are refused.**
A row too large for any page is refused, or shown with the sizes of its largest values in their place.
The message says what to select instead.

**Helm users have something to do.**
The chart now gives 1 GiB with a heap of 640 MiB.
If your values set only a memory limit of 512 MiB, the upgrade to 2.9.0 stops until you set `maxOldSpaceSizeMiB` too.

**It is still one process.**
All of this makes running out of memory less likely, and it ends the server for everybody when it happens.

For a few people reading ordinary rows, 512 MiB is enough.
For a server many people use, give it 1 GiB.
The [memory guide](https://github.com/libredb/libredb-studio/blob/main/docs/MEMORY.md) has the table for each way of installing Studio, and what the exit codes mean when it does run out.
