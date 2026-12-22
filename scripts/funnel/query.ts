// The funnel's one query (openspec: funnel): how far the accounts created in
// each month get, as counts only. SQLite's SQL (strftime, window functions) is
// fine here: the script only runs against D1, and the app's rule against
// database-specific SQL is for the app's code. Run by `pnpm funnel`.

/** The twelve latest months with accounts. */
export const FUNNEL_MONTHS = 12

export const FUNNEL_SQL = `
WITH first_access AS (
  SELECT
    user_id,
    property_id,
    created_at AS at,
    ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at, property_id) AS n
  FROM property_access
),
accounts AS (
  SELECT
    u.id,
    strftime('%Y-%m', u.created_at / 1000, 'unixepoch') AS month,
    u.deleted_at IS NOT NULL AS deleted,
    u.name <> '' AS named,
    EXISTS (SELECT 1 FROM property_access a WHERE a.user_id = u.id) AS flat,
    EXISTS (SELECT 1 FROM tenancies t WHERE t.created_by = u.id) AS tenancy,
    (
      EXISTS (SELECT 1 FROM rent_payments r WHERE r.created_by = u.id)
      OR EXISTS (SELECT 1 FROM transactions x WHERE x.created_by = u.id)
    ) AS activity,
    EXISTS (SELECT 1 FROM plus_subscriptions p WHERE p.user_id = u.id) AS plus,
    EXISTS (
      SELECT 1
      FROM first_access f
      JOIN property_access o
        ON o.property_id = f.property_id
        AND o.user_id <> f.user_id
        AND o.created_at < f.at
      WHERE f.user_id = u.id AND f.n = 1
    ) AS invited
  FROM user u
)
SELECT
  month,
  CASE WHEN invited THEN 'invited' ELSE 'other' END AS kind,
  SUM(NOT deleted) AS accounts,
  SUM(NOT deleted AND named) AS named,
  SUM(NOT deleted AND flat) AS flat,
  SUM(NOT deleted AND tenancy) AS tenancy,
  SUM(NOT deleted AND activity) AS activity,
  SUM(NOT deleted AND plus) AS plus,
  SUM(deleted) AS deleted
FROM accounts
WHERE month IN (
  SELECT DISTINCT month FROM accounts ORDER BY month DESC LIMIT ${String(FUNNEL_MONTHS)}
)
GROUP BY month, kind
ORDER BY month DESC, kind
`.trim()
