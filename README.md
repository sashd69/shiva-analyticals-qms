# Shiva Analyticals: Quotation Management & Sales Portal

A role-based portal for a testing laboratory, started during a web development internship (June to July 2025).

**Live demo:** https://shiva-analyticals-qms.vercel.app (demo logins are shown on the sign-in page)

## Roles
- **Sales:** contact log, quotations with PDF download, sales analytics
- **Support:** sample analysis and complaint management
- **Management:** department performance, employee and resource views
- **Admin:** departments, login credentials, system configuration, audit log view

## Stack
React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, jsPDF

## Run it
```
npm install
npm run dev
```

## Two modes
**With the API (full application).** Set `VITE_API_URL` (see `.env.example`) and run the C# / SQL Server backend, `QuotationApi`.
Sign-up, sign-in, contacts, quotations, approvals, samples, complaints, sales targets, users and the audit log are all stored in
the database. Every dashboard figure is calculated from saved data, and each role only sees what it is allowed to.
New accounts start empty. Roles: Sales and Support can sign up; Management and Admin accounts are created by an admin.

**Without the API (public demo).** The hosted site has no backend, so it runs on sample data kept in the browser (localStorage).
Sign-in there is a front-end demo, not real authentication.
