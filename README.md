
## GitHub deployment

The Vercel project builds the device-only workspace and hosted Excel pane with Node.js 24 via `node publish.mjs`. Only public frontend assets are copied. No signing key, provider key, or account credentials are bundled. The separate cloud workspace remains on its original host.

Download /SheetAI.xml from production. Load it once in Excel Online under Home → Add-ins → More Settings → Upload My Add-in if allowed by your organization. Review selections before writing. Test on a disposable workbook. Source changes on main deploy to the same pane URL. Manifest permission changes may require reinstallation.
