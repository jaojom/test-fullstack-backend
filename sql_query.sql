
SELECT * FROM public.users as u
WHERE u.name = 'John10'
-- WHERE u.name ILIKE 'john%' -- OR u.email ILIKE '%john%'
ORDER BY u.name


SELECT * FROM public.users as u
WHERE u.name ILIKE 'john%' -- OR u.email ILIKE '%john%'
ORDER BY u.name


LIMIT 5 OFFSET 10

SELECT 	* FROM public.products

SELECT * FROM public.orders
Where user_id = 1


SELECT u.id, u.name, u.email, u.created_at,
COUNT(o.id) AS "orderCount",
COALESCE(SUM(o.amount * p.price), 0) AS "orderTotal"
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
LEFT JOIN products p ON o.product_id = p.id

-- WHERE u.name ILIKE '%john%' OR u.email ILIKE '%john%'
GROUP BY u.id
ORDER BY createdAt -- created_at
-- ORDER BY name desc

-- LIMIT 10 OFFSET 0


SELECT u.id, u.name, o.*
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
WHERE user_id = 1


select * from user_order_summary


SELECT COUNT(*) FROM users u
WHERE u.name ILIKE '%john%' OR u.email ILIKE '%john%'



SELECT
u.id,
u.name,
u.email,
u.created_at,
COALESCE(s.order_count, 0) AS "orderCount",
COALESCE(s.order_total, 0) AS "orderTotal"
FROM users u
LEFT JOIN user_order_summary s ON u.id = s.user_id
WHERE u.name ILIKE '%%' OR u.email ILIKE '%%'
ORDER BY s.order_total ASC
-- ORDER BY COALESCE(SUM(o.amount * p.price),0) ASC
LIMIT 50 OFFSET 0


