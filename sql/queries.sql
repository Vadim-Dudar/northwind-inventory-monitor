-- ============================================================================
-- Northwind Inventory Monitor — SQL Queries
-- Tables: Products, Categories, Suppliers
-- Note: Discontinued = 0 (active), Discontinued = 1 (discontinued)
-- ============================================================================

-- 1. Active products costing more than 20, ordered from most expensive
SELECT
    p.ProductName,
    p.UnitPrice
FROM Products AS p
WHERE p.Discontinued = 0
  AND p.UnitPrice > 20
ORDER BY p.UnitPrice DESC;

-- 2. All products belonging to the 'Seafood' category
SELECT
    p.ProductName,
    c.CategoryName
FROM Products AS p
INNER JOIN Categories AS c
    ON p.CategoryID = c.CategoryID
WHERE c.CategoryName = 'Seafood';

-- 3. Active products needing reorder, with category and supplier details
SELECT
    p.ProductName,
    c.CategoryName,
    s.CompanyName,
    s.Country
FROM Products AS p
INNER JOIN Categories AS c
    ON p.CategoryID = c.CategoryID
INNER JOIN Suppliers AS s
    ON p.SupplierID = s.SupplierID
WHERE p.Discontinued = 0
  AND p.UnitsInStock <= p.ReorderLevel;
