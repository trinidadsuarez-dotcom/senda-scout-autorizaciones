import { integer, sqliteTable, text, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
export const settings = sqliteTable('settings', {id:text('id').primaryKey(),data:text('data').notNull()});
export const participants = sqliteTable('participants', {id:text('id').primaryKey(),data:text('data').notNull(),createdAt:text('created_at').notNull()});
export const activities = sqliteTable('activities', {id:text('id').primaryKey(),data:text('data').notNull(),createdAt:text('created_at').notNull()});
export const requests = sqliteTable('requests', {
  id:text('id').primaryKey(),activityId:text('activity_id').notNull().references(()=>activities.id),
  participantId:text('participant_id').notNull().references(()=>participants.id),data:text('data').notNull(),createdAt:text('created_at').notNull(),
},table=>[uniqueIndex('requests_activity_participant').on(table.activityId,table.participantId)]);
export const signatures = sqliteTable('signatures', {
  id:text('id').primaryKey(),requestId:text('request_id').notNull().references(()=>requests.id,{onDelete:'cascade'}),slot:integer('slot').notNull(),data:text('data').notNull(),
},table=>[uniqueIndex('signatures_request_slot').on(table.requestId,table.slot),index('signatures_request').on(table.requestId)]);
