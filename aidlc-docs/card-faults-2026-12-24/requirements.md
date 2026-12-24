# A part that breaks costs only itself: requirements

## Ask (2026-12-24)

When a part of the data does not come, no page answers with a bare 500. That part says so kindly. One log for the whole app,
in JSON, tells who, what, where, when and why, with the number of the question, from the server and from the browser. The
pages ask the server through axios, and how they ask can be set. Shell Console is the example.

## Requirements

1. A field or a card that cannot be made is left out alone. The rest of the page stays.
2. The card says what happened and what to do, and shows the number that finds it in the log. It can be asked for again.
3. Every line of the log has the same fields, whether the server or a browser wrote it, and one number joins the two.
4. The log holds no name or id of a learner, and no words of an error that may quote the data.
5. All questions to this server go through one client. Its time limit, new tries and first wait are settings of the server.
6. A page does not ask again for what the server says it broke on, only for what did not answer.

## Questions

None.
