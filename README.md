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

## What this demo does not do
- Data is sample data kept in the browser (localStorage). It is cleared on sign out.
- Sign-in is a front-end demo, not real authentication.
- There is no live database connection in this repository.
- Some dashboard figures are fixed sample values, and some screens are unfinished.
