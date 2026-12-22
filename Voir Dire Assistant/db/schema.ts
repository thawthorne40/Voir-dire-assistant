import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const trials=sqliteTable("trials",{id:text("id").primaryKey(),owner:text("owner").notNull(),members:text("members").notNull(),title:text("title").notNull(),rev:integer("rev").notNull(),body:text("body").notNull(),activity:text("activity").notNull()});
