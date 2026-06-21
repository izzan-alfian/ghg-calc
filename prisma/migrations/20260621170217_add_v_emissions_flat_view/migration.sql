-- PROJECT-PLAN.md Section 13.2: flattened read-only view for Tableau / any BI tool.
CREATE OR REPLACE VIEW v_emissions_flat AS
SELECT
  u.id            AS user_id,
  p.id            AS project_id,
  p.name          AS project_name,
  p.companyName   AS company_name,
  fy.year         AS fiscal_year,
  1               AS scope,
  s1.subcategory  AS category_or_subcategory,
  s1.itemKey      AS item,
  NULL            AS method,
  s1.quantity     AS quantity,
  s1.unit         AS unit,
  s1.co2eKg       AS co2e_kg,
  s1.co2eKg / 1000 AS co2e_tonnes,
  s1.createdAt    AS created_at
FROM Scope1Record s1
JOIN FiscalYear fy ON fy.id = s1.fiscalYearId
JOIN Project p ON p.id = fy.projectId
JOIN User u ON u.id = p.userId

UNION ALL

SELECT
  u.id, p.id, p.name, p.companyName, fy.year, 2,
  s2.energyType, s2.regionKey, s2.method, s2.quantity, s2.unit,
  s2.co2eKg, s2.co2eKg / 1000, s2.createdAt
FROM Scope2Record s2
JOIN FiscalYear fy ON fy.id = s2.fiscalYearId
JOIN Project p ON p.id = fy.projectId
JOIN User u ON u.id = p.userId

UNION ALL

SELECT
  u.id, p.id, p.name, p.companyName, fy.year, 3,
  CAST(s3.category AS CHAR) COLLATE utf8mb4_unicode_ci, s3.itemKey, s3.method, s3.quantity, s3.unit,
  s3.co2eKg, s3.co2eKg / 1000, s3.createdAt
FROM Scope3Record s3
JOIN FiscalYear fy ON fy.id = s3.fiscalYearId
JOIN Project p ON p.id = fy.projectId
JOIN User u ON u.id = p.userId;
