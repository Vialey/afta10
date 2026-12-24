// npm run db:migrate — creates or updates the database tables.
import { runMigrations } from "./db";

runMigrations()
  .then(() => console.log("Database is up to date."))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
