import {sqliteTable, text, integer, index} from 'drizzle-orm/sqlite-core';

export const candidates = sqliteTable('candidates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  title: text('title').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  location: text('location').notNull(),
  skills: text('skills').notNull(),
  stage: text('stage').notNull(),
  availability: text('availability').notNull(),
  notes: text('notes').notNull(),
  owner: text('owner').notNull(),
  updated: integer('updated').notNull(),
}, t => [index("by_recruiter").on(t.owner)]);
