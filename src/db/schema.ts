import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('operator'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const departements = pgTable('departements', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  livraisonLabel: text('livraison_label').notNull(),
  category: text('category').notNull().default('national'),
  colorDonut: text('color_donut').notNull(),
  colorTreemap: text('color_treemap').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const communes = pgTable('communes', {
  id: serial('id').primaryKey(),
  departementCode: text('departement_code')
    .notNull()
    .references(() => departements.code),
  codDepartement: text('cod_departement'),
  codCommune: text('cod_commune'),
  name: text('name').notNull().unique(),
  femmeCount: integer('femme_count').notNull().default(0),
  hommeCount: integer('homme_count').notNull().default(0),
  totalInscrits: integer('total_inscrits').notNull().default(0),
  totalLivres: integer('total_livres').notNull().default(0),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bureaus = pgTable('bureaus', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  departementCode: text('departement_code')
    .notNull()
    .references(() => departements.code),
  communeName: text('commune_name').notNull(),
  address: text('address').notNull(),
  operatingHours: text('operating_hours'),
  contactPerson: text('contact_person'),
  phone: text('phone'),
  status: text('status').notNull().default('active'),
  stationsCount: integer('stations_count').notNull().default(4),
  dailyCapacity: integer('daily_capacity').notNull().default(250),
  todayInscriptions: integer('today_inscriptions').notNull().default(0),
  todayDeliveries: integer('today_deliveries').notNull().default(0),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  userEmail: text('user_email').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetName: text('target_name').notNull(),
  deltaFemme: integer('delta_femme').notNull().default(0),
  deltaHomme: integer('delta_homme').notNull().default(0),
  deltaLivres: integer('delta_livres').notNull().default(0),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const importBatches = pgTable('import_batches', {
  id: serial('id').primaryKey(),
  importType: text('import_type').notNull(),
  mode: text('mode').notNull().default('replace'),
  fileName: text('file_name').notNull(),
  rowsProcessed: integer('rows_processed').notNull().default(0),
  communesAffected: integer('communes_affected').notNull().default(0),
  totalQuantity: integer('total_quantity').notNull().default(0),
  userUid: text('user_uid').notNull(),
  userEmail: text('user_email').notNull(),
  warnings: text('warnings').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  configJson: text('config_json').notNull(),
  updatedBy: text('updated_by').notNull().default('system@oni.gouv.ht'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customPages = pgTable('custom_pages', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  menuLabel: text('menu_label').notNull(),
  icon: text('icon').notNull().default('file'),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  layout: text('layout').notNull().default('cards'),
  blocksJson: text('blocks_json').notNull().default('[]'),
  visible: boolean('visible').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ageSexDemographics = pgTable('age_sex_demographics', {
  id: serial('id').primaryKey(),
  ageGroup: text('age_group').notNull().unique(),
  femmeInscrits: integer('femme_inscrits').notNull().default(0),
  hommeInscrits: integer('homme_inscrits').notNull().default(0),
  femmeLivres: integer('femme_livres').notNull().default(0),
  hommeLivres: integer('homme_livres').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});


export type UserRecord = typeof users.$inferSelect;
export type SessionRecord = typeof sessions.$inferSelect;
export type DepartementRecord = typeof departements.$inferSelect;
export type CommuneRecord = typeof communes.$inferSelect;
export type BureauRecord = typeof bureaus.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
export type ImportBatchRecord = typeof importBatches.$inferSelect;
export type SiteSettingRecord = typeof siteSettings.$inferSelect;
export type CustomPageRecord = typeof customPages.$inferSelect;
