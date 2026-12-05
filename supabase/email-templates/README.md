# Auth email templates

Supabase sends these; they are not deployed from here. Paste each file into
Supabase → Authentication → Emails → Templates and save.

| File                  | Template                                        | Subject                                         |
| --------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `confirm-signup.html` | Confirm signup (first sign-in with a new email) | Welcome to Chalkline, please confirm your email |
| `magic-link.html`     | Magic Link (every later email sign-in)          | Your Chalkline sign-in link                     |

Chalkline signs people in with `signInWithOtp`, so both templates are needed. Keep
`{{ .ConfirmationURL }}` exactly as it is.
