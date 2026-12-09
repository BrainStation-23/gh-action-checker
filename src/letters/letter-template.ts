/** The one leave letter template (LM-FR-07). Placeholders: name, type, from, to, days. */
export const LETTER_TEMPLATE = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Leave letter</title>
<style>
body { font-family: "Noto Sans Bengali", "Segoe UI", Arial, sans-serif; max-width: 40rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; }
h1 { font-size: 1.4rem; }
</style>
</head>
<body>
<h1>Leave approval letter</h1>
<p>Dear {{name}},</p>
<p>Your {{type}} request from {{from}} to {{to}} ({{days}} working days) has been approved.</p>
<p>Acme Textiles, Human Resources</p>
</body>
</html>
`;
