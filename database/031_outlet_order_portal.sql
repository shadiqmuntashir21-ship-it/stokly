-- Outlet self-service ordering. Additive: existing orders and staff access stay unchanged.
CREATE TABLE IF NOT EXISTS outlet_order_links (
 outlet_id uuid PRIMARY KEY REFERENCES outlets(id),
 token_hash char(64) NOT NULL UNIQUE,
 active boolean NOT NULL DEFAULT true,
 created_by text NOT NULL REFERENCES "user"(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 rotated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outlet_order_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_key uuid NOT NULL UNIQUE,
 outlet_id uuid NOT NULL REFERENCES outlets(id),
 desired_delivery date,
 note varchar(400) NOT NULL DEFAULT '',
 status varchar(16) NOT NULL DEFAULT 'new' CHECK(status IN ('new','accepted','rejected')),
 accepted_order_id uuid UNIQUE REFERENCES customer_orders(id),
 reviewed_by text REFERENCES "user"(id),
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_outlet_order_requests_status ON outlet_order_requests(status,created_at DESC);

CREATE TABLE IF NOT EXISTS outlet_order_request_items (
 request_id uuid NOT NULL REFERENCES outlet_order_requests(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES products(id),
 quantity integer NOT NULL CHECK(quantity>0),
 unit_price numeric(16,2) NOT NULL CHECK(unit_price>0),
 PRIMARY KEY(request_id,product_id)
);
