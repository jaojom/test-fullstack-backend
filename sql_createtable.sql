-- Table: public.users

-- DROP TABLE IF EXISTS public.users;

CREATE TABLE IF NOT EXISTS public.users
(
    id integer NOT NULL GENERATED ALWAYS AS IDENTITY ( INCREMENT 1 START 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1 ),
    name text COLLATE pg_catalog."default",
    email text COLLATE pg_catalog."default",
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT "User_pkey" PRIMARY KEY (id)
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.users
    OWNER to myuser;

----------------------

-- -- Primary key
-- CREATE UNIQUE INDEX users_pkey ON users(id);

-- Searchable fields (ใช้ ILIKE หรือ LOWER)
CREATE INDEX idx_users_name_lower ON users (LOWER(name));
CREATE INDEX idx_users_email_lower ON users (LOWER(email));

-- สำหรับ sorting และ pagination
CREATE INDEX idx_users_createdat ON users (created_at);
-----------------------
-- Table: public.products

-- DROP TABLE IF EXISTS public.products;

CREATE TABLE IF NOT EXISTS public.products
(
    id integer NOT NULL GENERATED ALWAYS AS IDENTITY ( INCREMENT 1 START 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1 ),
    name text COLLATE pg_catalog."default",
    price numeric(10,2),
    CONSTRAINT "Product_pkey" PRIMARY KEY (id)
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.products
    OWNER to myuser;

-----------------------
-- Table: public.orders

-- DROP TABLE IF EXISTS public.orders;

CREATE TABLE IF NOT EXISTS public.orders
(
    id integer NOT NULL GENERATED ALWAYS AS IDENTITY ( INCREMENT 1 START 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1 ),
    user_id integer,
    product_id integer,
    amount integer,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT "Order_pkey" PRIMARY KEY (id),
    CONSTRAINT order_product_id_fk FOREIGN KEY (product_id)
        REFERENCES public.products (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
        NOT VALID,
    CONSTRAINT order_user_id_fk FOREIGN KEY (user_id)
        REFERENCES public.users (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
        NOT VALID
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.orders
    OWNER to myuser;

------ Index
-- -- Primary key
-- CREATE UNIQUE INDEX orders_pkey ON orders(id);

-- Join และ aggregate ต่อ user
CREATE INDEX idx_orders_user_id ON orders(user_id);

-- ใช้ใน endpoint /api/users/:id/orders ที่มี pagination + sort
CREATE INDEX idx_orders_user_id_createdat ON orders(user_id, created_at DESC);

-- Aggregate โดย SUM(amount)
CREATE INDEX idx_orders_user_id_amount ON orders(user_id, amount);

-- Join กับ products
CREATE INDEX idx_orders_product_id ON orders(product_id);

---------------------
-- Avoid O(n) scans on every request when n=50k—use Map indexes and pre-aggregations

CREATE MATERIALIZED VIEW user_order_summary AS
SELECT
  u.id AS user_id,
  COUNT(o.id) AS order_count,
  COALESCE(SUM(o.amount * p.price), 0) AS order_total
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
LEFT JOIN products p ON o.product_id = p.id
GROUP BY u.id;

